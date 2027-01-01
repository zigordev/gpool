import { conflict, decodeCursor, invalidFields, type Page, pageOf, parseSort } from '@zigordev/api';
import type { Language } from '@zigordev/email';
import { breaksReference } from '../../db/errors.ts';
import { type PicksLock, toPicksLock } from '../picks/lock.ts';
import { gamesFor, gamesIn } from '../rules/bracket.ts';
import { noPool } from './membership.ts';
import type {
  Listing,
  OpenSeasonRow,
  PoolChangeRow,
  PoolMemberRow,
  PoolRow,
  PoolsRepository,
} from './repository.ts';
import {
  type CreatePool,
  mostPools,
  type NewInvitation,
  type OpenSeason,
  type Pool,
  type PoolChange,
  type PoolMember,
  type PoolSettings,
} from './schemas.ts';

export interface ListQuery {
  readonly sort: string;
  readonly limit: number;
  readonly cursor?: string | undefined;
}

interface ChangesQuery extends ListQuery {
  readonly kind?: PoolChange['kind'] | undefined;
}

export interface ChangedPool {
  readonly pool: Pool;
  readonly changes: readonly PoolChange['kind'][];
}

type SeasonNames = Omit<OpenSeasonRow, 'hasKnockout' | 'createdAt' | 'updatedAt'>;

export function seasonOf(row: SeasonNames): Pool['season'] {
  return {
    id: row.seasonId,
    name: row.seasonName,
    competition: {
      id: row.competitionId,
      names: { en: row.competitionNameEn, es: row.competitionNameEs },
    },
  };
}

function toOpenSeason(row: OpenSeasonRow): OpenSeason {
  return {
    ...seasonOf(row),
    games: gamesFor(row.hasKnockout),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function noteOf({ note, noteBy, noteAt }: PoolRow): Pool['note'] {
  return note === null || noteAt === null
    ? null
    : { text: note, by: noteBy, pinnedAt: noteAt.toISOString() };
}

function toPool(row: PoolRow): Pool {
  return {
    id: row.id,
    shortId: row.shortId,
    name: row.name,
    season: seasonOf(row),
    memberCount: row.memberCount,
    adminCount: row.adminCount,
    inviteCode: row.inviteCode,
    joining: row.joining,
    memberLimit: row.memberLimit,
    games: gamesIn(row.rules),
    picksLock: toPicksLock(row),
    requestCount: row.role === 'admin' ? row.requestCount : null,
    missingPicks: row.missingPicks,
    memberId: row.memberId,
    role: row.role,
    joinedAt: row.joinedAt.toISOString(),
    note: noteOf(row),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toMember(row: PoolMemberRow): PoolMember {
  return { ...row, joinedAt: row.joinedAt.toISOString() };
}

function toChange(row: PoolChangeRow): PoolChange {
  return { ...row, createdAt: row.createdAt.toISOString() };
}

function notOpen(): Error {
  return invalidFields([
    {
      in: 'body',
      pointer: '/seasonId',
      code: 'not_open',
      detail: 'is no season that a new pool can follow',
    },
  ]);
}

export function checkPools(poolsOfPerson: number): void {
  if (poolsOfPerson >= mostPools) {
    throw conflict('pool.too_many', `One person can be in ${mostPools} pools at most.`, {
      most: mostPools,
    });
  }
}

function checkLimit(memberLimit: number, people: number): void {
  if (memberLimit < people) {
    throw conflict(
      'pool.limit_too_low',
      `${people} people are in this pool or ask to join it, so its limit cannot be lower.`,
      { least: people }
    );
  }
}

function checkLock(picksLock: PicksLock): void {
  if (picksLock.at === 'date' && Date.parse(picksLock.date) <= Date.now()) {
    throw invalidFields([
      {
        in: 'body',
        pointer: '/picksLock/date',
        code: 'date_passed',
        detail: 'is not in the future',
      },
    ]);
  }
}

export async function pageFrom<Row, Item extends { readonly id: string }>(
  query: ListQuery,
  read: (listing: Listing) => Promise<Row[]>,
  toItem: (row: Row) => Item,
  momentOf: (item: Item) => string
): Promise<Page<Item>> {
  const rows = await read({
    direction: parseSort(query.sort).direction,
    after: query.cursor === undefined ? undefined : decodeCursor(query.cursor, query.sort, 2),
    limit: query.limit,
  });
  return pageOf(rows.map(toItem), query.limit, query.sort, (item) => [momentOf(item), item.id]);
}

export function poolsService(repository: PoolsRepository) {
  async function get(poolId: string, userId: string): Promise<Pool> {
    const row = await repository.find(poolId, userId);
    if (row === undefined) {
      throw noPool(poolId);
    }
    return toPool(row);
  }

  return {
    get,
    async openSeasons(query: ListQuery): Promise<Page<OpenSeason>> {
      return pageFrom(query, repository.openSeasons, toOpenSeason, (season) => season.createdAt);
    },
    async list(query: ListQuery, userId: string): Promise<Page<Pool>> {
      return pageFrom(
        query,
        (listing) => repository.list(userId, listing),
        toPool,
        (pool) => pool.joinedAt
      );
    },
    async create(pool: CreatePool, userId: string, language: Language): Promise<Pool> {
      if (!(await repository.isOpen(pool.seasonId))) {
        throw notOpen();
      }
      try {
        return await get(await repository.create(pool, userId, { language, checkPools }), userId);
      } catch (error) {
        throw breaksReference(error, 'pools_season_id_seasons_id_fk') ? notOpen() : error;
      }
    },
    async update(poolId: string, settings: PoolSettings, adminId: string): Promise<ChangedPool> {
      const changes = await repository.update(poolId, settings, {
        adminId,
        checkLimit,
        checkLock,
      });
      return { pool: await get(poolId, adminId), changes };
    },
    async replaceInvitation(poolId: string, userId: string): Promise<NewInvitation> {
      return { code: await repository.replaceInvitation(poolId, userId) };
    },
    async members(query: ListQuery, poolId: string, userId: string): Promise<Page<PoolMember>> {
      return pageFrom(
        query,
        (listing) => repository.members(poolId, userId, listing),
        toMember,
        (member) => member.joinedAt
      );
    },
    async changes({ kind, ...query }: ChangesQuery, poolId: string): Promise<Page<PoolChange>> {
      return pageFrom(
        query,
        (listing) => repository.changes(poolId, listing, kind && [kind]),
        toChange,
        (change) => change.createdAt
      );
    },
  };
}

export type PoolsService = ReturnType<typeof poolsService>;
