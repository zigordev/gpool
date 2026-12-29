import { afterCursor, type CursorValue, keysetOrder, type SortDirection } from '@zigordev/api';
import type { Database } from '@zigordev/events';
import { and, eq, gt, inArray, ne, notExists } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import {
  competitions,
  matches,
  poolChanges,
  poolMembers,
  pools,
  results,
  seasons,
  users,
} from '../../db/schema.ts';
import { roundsOfSeason } from '../matches/repository.ts';
import { plannedMatches } from '../seasons/repository.ts';
import { tellPerson } from './live.ts';
import type { CreatePool } from './schemas.ts';
import { type NewShortId, newShortId } from './short-id.ts';

export interface Listing {
  readonly direction: SortDirection;
  readonly after: readonly CursorValue[] | undefined;
  readonly limit: number;
}

const tries = 5;
const others = alias(poolMembers, 'others');

const seasonColumns = {
  seasonId: seasons.id,
  seasonName: seasons.name,
  competitionId: competitions.id,
  competitionNameEn: competitions.nameEn,
  competitionNameEs: competitions.nameEs,
} as const;

function stillPlayed(db: Database) {
  const played = db
    .select({ id: matches.id })
    .from(matches)
    .where(inArray(matches.roundId, roundsOfSeason(db, seasons.id)));
  return gt(plannedMatches, db.$count(results, inArray(results.matchId, played)));
}

function poolRows(db: Database) {
  return db
    .select({
      id: pools.id,
      shortId: pools.shortId,
      name: pools.name,
      ...seasonColumns,
      memberCount: db.$count(poolMembers, eq(poolMembers.poolId, pools.id)),
      role: poolMembers.role,
      joinedAt: poolMembers.createdAt,
      createdAt: pools.createdAt,
      updatedAt: pools.updatedAt,
    })
    .from(poolMembers)
    .innerJoin(pools, eq(pools.id, poolMembers.poolId))
    .innerJoin(seasons, eq(seasons.id, pools.seasonId))
    .innerJoin(competitions, eq(competitions.id, seasons.competitionId));
}

export function poolsRepository(db: Database, shortId: NewShortId = newShortId) {
  async function insertPool(tx: Database, pool: CreatePool): Promise<string> {
    for (let left = tries; left > 0; left -= 1) {
      const [made] = await tx
        .insert(pools)
        .values({ ...pool, shortId: shortId() })
        .onConflictDoNothing({ target: pools.shortId })
        .returning({ id: pools.id });
      if (made !== undefined) {
        return made.id;
      }
    }
    throw new Error(`No free short id was found in ${tries} tries`);
  }

  return {
    async openSeasons({ direction, after, limit }: Listing) {
      const columns = [seasons.createdAt, seasons.id] as const;
      return db
        .select({ ...seasonColumns, createdAt: seasons.createdAt, updatedAt: seasons.updatedAt })
        .from(seasons)
        .innerJoin(competitions, eq(competitions.id, seasons.competitionId))
        .where(and(stillPlayed(db), afterCursor(columns, direction, after)))
        .orderBy(...keysetOrder(columns, direction))
        .limit(limit + 1);
    },
    async isOpen(seasonId: string): Promise<boolean> {
      return (await db.$count(seasons, and(eq(seasons.id, seasonId), stillPlayed(db)))) > 0;
    },
    async list(userId: string, { direction, after, limit }: Listing) {
      const columns = [poolMembers.createdAt, pools.id] as const;
      return poolRows(db)
        .where(and(eq(poolMembers.userId, userId), afterCursor(columns, direction, after)))
        .orderBy(...keysetOrder(columns, direction))
        .limit(limit + 1);
    },
    async count(userId: string): Promise<number> {
      return db.$count(poolMembers, eq(poolMembers.userId, userId));
    },
    async find(poolId: string, userId: string) {
      const [pool] = await poolRows(db).where(
        and(eq(pools.id, poolId), eq(poolMembers.userId, userId))
      );
      return pool;
    },
    async create(pool: CreatePool, userId: string): Promise<string> {
      return db.transaction(async (tx) => {
        const poolId = await insertPool(tx, pool);
        await tx.insert(poolMembers).values({ poolId, userId, role: 'admin' });
        await tx.insert(poolChanges).values({ poolId, kind: 'pool_made', actorId: userId });
        await tellPerson(tx, userId, 'pool.created', poolId);
        return poolId;
      });
    },
    async members(poolId: string, { direction, after, limit }: Listing) {
      const columns = [poolMembers.createdAt, poolMembers.id] as const;
      return db
        .select({
          id: poolMembers.id,
          name: users.name,
          role: poolMembers.role,
          joinedAt: poolMembers.createdAt,
        })
        .from(poolMembers)
        .innerJoin(users, eq(users.id, poolMembers.userId))
        .where(and(eq(poolMembers.poolId, poolId), afterCursor(columns, direction, after)))
        .orderBy(...keysetOrder(columns, direction))
        .limit(limit + 1);
    },
    async changes(poolId: string, { direction, after, limit }: Listing) {
      const columns = [poolChanges.createdAt, poolChanges.id] as const;
      return db
        .select({
          id: poolChanges.id,
          kind: poolChanges.kind,
          by: users.name,
          createdAt: poolChanges.createdAt,
        })
        .from(poolChanges)
        .leftJoin(users, eq(users.id, poolChanges.actorId))
        .where(and(eq(poolChanges.poolId, poolId), afterCursor(columns, direction, after)))
        .orderBy(...keysetOrder(columns, direction))
        .limit(limit + 1);
    },
  };
}

export async function deletePoolsOnlyOf(db: Database, userId: string): Promise<string[]> {
  const deleted = await db
    .delete(pools)
    .where(
      and(
        inArray(
          pools.id,
          db
            .select({ id: poolMembers.poolId })
            .from(poolMembers)
            .where(eq(poolMembers.userId, userId))
        ),
        notExists(
          db
            .select({ id: others.id })
            .from(others)
            .where(and(eq(others.poolId, pools.id), ne(others.userId, userId)))
        )
      )
    )
    .returning({ id: pools.id });
  return deleted.map(({ id }) => id);
}

export type PoolsRepository = ReturnType<typeof poolsRepository>;
export type OpenSeasonRow = Awaited<ReturnType<PoolsRepository['openSeasons']>>[number];
export type PoolRow = Awaited<ReturnType<PoolsRepository['list']>>[number];
export type PoolMemberRow = Awaited<ReturnType<PoolsRepository['members']>>[number];
export type PoolChangeRow = Awaited<ReturnType<PoolsRepository['changes']>>[number];
