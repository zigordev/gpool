import { conflict, decodeCursor, invalidFields, type Page, pageOf, parseSort } from '@zigordev/api';
import type { Language } from '@zigordev/email';
import { breaksReference } from '../../db/errors.ts';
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
  type PoolChanges,
  type PoolMember,
} from './schemas.ts';

export interface ListQuery {
  readonly sort: string;
  readonly limit: number;
  readonly cursor?: string | undefined;
}

type SeasonNames = Omit<OpenSeasonRow, 'createdAt' | 'updatedAt'>;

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
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toPool(row: PoolRow): Pool {
  return {
    id: row.id,
    shortId: row.shortId,
    name: row.name,
    season: seasonOf(row),
    memberCount: row.memberCount,
    inviteCode: row.inviteCode,
    joining: row.joining,
    requestCount: row.role === 'admin' ? row.requestCount : null,
    role: row.role,
    joinedAt: row.joinedAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toMember(row: PoolMemberRow): PoolMember {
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

export function tooManyPools(): Error {
  return conflict('pool.too_many', `One person can be in ${mostPools} pools at most.`, {
    most: mostPools,
  });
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
      if ((await repository.count(userId)) >= mostPools) {
        throw tooManyPools();
      }
      try {
        return await get(await repository.create(pool, userId, language), userId);
      } catch (error) {
        throw breaksReference(error, 'pools_season_id_seasons_id_fk') ? notOpen() : error;
      }
    },
    async update(poolId: string, { joining }: PoolChanges, userId: string): Promise<Pool> {
      await repository.setJoining(poolId, joining, userId);
      return get(poolId, userId);
    },
    async replaceInvitation(poolId: string, userId: string): Promise<NewInvitation> {
      const code = await repository.replaceInvitation(poolId, userId);
      if (code === undefined) {
        throw noPool(poolId);
      }
      return { code };
    },
    async members(query: ListQuery, poolId: string, userId: string): Promise<Page<PoolMember>> {
      return pageFrom(
        query,
        (listing) => repository.members(poolId, userId, listing),
        toMember,
        (member) => member.joinedAt
      );
    },
    async changes(query: ListQuery, poolId: string): Promise<Page<PoolChange>> {
      return pageFrom(
        query,
        (listing) => repository.changes(poolId, listing),
        toChange,
        (change) => change.createdAt
      );
    },
  };
}

export type PoolsService = ReturnType<typeof poolsService>;
