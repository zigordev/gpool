import { afterCursor, type CursorValue, keysetOrder, type SortDirection } from '@zigordev/api';
import type { Language } from '@zigordev/email';
import type { Database } from '@zigordev/events';
import { and, asc, eq, gt, inArray, notExists, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import {
  competitions,
  matches,
  poolChanges,
  poolMembers,
  poolRequests,
  pools,
  results,
  seasons,
  users,
} from '../../db/schema.ts';
import { rememberLanguage } from '../account/email-settings.ts';
import { roundsOfSeason } from '../matches/repository.ts';
import { plannedMatches } from '../seasons/repository.ts';
import { tellAdmins, tellPerson, tellPool } from './live.ts';
import { lockPool } from './lock.ts';
import type { CreatePool, Pool } from './schemas.ts';
import { type NewShortId, newShortId } from './short-id.ts';

export interface Listing {
  readonly direction: SortDirection;
  readonly after: readonly CursorValue[] | undefined;
  readonly limit: number;
}

const tries = 5;
const actors = alias(users, 'actors');
const subjects = alias(users, 'subjects');
const taken = alias(pools, 'taken');

export const seasonColumns = {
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
      inviteCode: pools.inviteCode,
      joining: pools.joining,
      requestCount: db.$count(poolRequests, eq(poolRequests.poolId, pools.id)),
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

export async function poolsOf(db: Database, userId: string): Promise<number> {
  const joined = await db.$count(poolMembers, eq(poolMembers.userId, userId));
  return joined + (await db.$count(poolRequests, eq(poolRequests.userId, userId)));
}

export function poolsRepository(db: Database, shortId: NewShortId = newShortId) {
  async function insertPool(tx: Database, pool: CreatePool): Promise<string> {
    for (let left = tries; left > 0; left -= 1) {
      const [made] = await tx
        .insert(pools)
        .values({ ...pool, shortId: shortId(), inviteCode: shortId() })
        .onConflictDoNothing()
        .returning({ id: pools.id });
      if (made !== undefined) {
        return made.id;
      }
    }
    throw new Error(`No free short id was found in ${tries} tries`);
  }

  async function newInviteCode(tx: Database, poolId: string): Promise<string> {
    for (let left = tries; left > 0; left -= 1) {
      const code = shortId();
      const [changed] = await tx
        .update(pools)
        .set({ inviteCode: code, updatedAt: sql`now()` })
        .where(
          and(
            eq(pools.id, poolId),
            notExists(tx.select({ id: taken.id }).from(taken).where(eq(taken.inviteCode, code)))
          )
        )
        .returning({ code: pools.inviteCode });
      if (changed !== undefined) {
        return changed.code;
      }
    }
    throw new Error(`No free invite code was found in ${tries} tries`);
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
      return poolsOf(db, userId);
    },
    async find(poolId: string, userId: string) {
      const [pool] = await poolRows(db).where(
        and(eq(pools.id, poolId), eq(poolMembers.userId, userId))
      );
      return pool;
    },
    async create(pool: CreatePool, userId: string, language: Language): Promise<string> {
      return db.transaction(async (tx) => {
        const poolId = await insertPool(tx, pool);
        await tx.insert(poolMembers).values({ poolId, userId, role: 'admin' });
        await tx.insert(poolChanges).values({ poolId, kind: 'pool_made', actorId: userId });
        await rememberLanguage(tx, userId, language);
        await tellPerson(tx, userId, 'pool.created', poolId);
        return poolId;
      });
    },
    async setJoining(poolId: string, joining: Pool['joining'], actorId: string): Promise<boolean> {
      return db.transaction(async (tx) => {
        const pool = await lockPool(tx, eq(pools.id, poolId));
        if (pool === undefined || pool.joining === joining) {
          return false;
        }
        await tx.update(pools).set({ joining, updatedAt: sql`now()` }).where(eq(pools.id, poolId));
        await tx.insert(poolChanges).values({ poolId, kind: `joining_${joining}`, actorId });
        await tellPool(tx, 'pool.updated', poolId);
        return true;
      });
    },
    async replaceInvitation(poolId: string, actorId: string): Promise<string | undefined> {
      return db.transaction(async (tx) => {
        if ((await lockPool(tx, eq(pools.id, poolId))) === undefined) {
          return undefined;
        }
        const code = await newInviteCode(tx, poolId);
        await tx.insert(poolChanges).values({ poolId, kind: 'link_replaced', actorId });
        await tellPool(tx, 'pool.updated', poolId);
        return code;
      });
    },
    async members(poolId: string, userId: string, { direction, after, limit }: Listing) {
      const columns = [poolMembers.createdAt, poolMembers.id] as const;
      return db
        .select({
          id: poolMembers.id,
          name: users.name,
          you: sql<boolean>`${poolMembers.userId} = ${userId}`,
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
          by: actors.name,
          about: subjects.name,
          createdAt: poolChanges.createdAt,
        })
        .from(poolChanges)
        .leftJoin(actors, eq(actors.id, poolChanges.actorId))
        .leftJoin(subjects, eq(subjects.id, poolChanges.subjectId))
        .where(and(eq(poolChanges.poolId, poolId), afterCursor(columns, direction, after)))
        .orderBy(...keysetOrder(columns, direction))
        .limit(limit + 1);
    },
  };
}

export interface LeftPools {
  readonly deleted: readonly string[];
  readonly passedOn: readonly string[];
}

async function passOnTheAdmin(tx: Database, poolId: string): Promise<boolean> {
  const members = await tx
    .select({ id: poolMembers.id, userId: poolMembers.userId, role: poolMembers.role })
    .from(poolMembers)
    .where(eq(poolMembers.poolId, poolId))
    .orderBy(asc(poolMembers.createdAt), asc(poolMembers.id));
  const [first] = members;
  if (first === undefined || members.some(({ role }) => role === 'admin')) {
    return false;
  }
  await tx
    .update(poolMembers)
    .set({ role: 'admin', updatedAt: sql`now()` })
    .where(eq(poolMembers.id, first.id));
  await tx.insert(poolChanges).values({ poolId, kind: 'admin_passed_on', subjectId: first.userId });
  return true;
}

export async function leaveEveryPool(db: Database, userId: string): Promise<LeftPools> {
  return db.transaction(async (tx) => {
    const asked = await tx
      .delete(poolRequests)
      .where(eq(poolRequests.userId, userId))
      .returning({ poolId: poolRequests.poolId });
    for (const { poolId } of asked) {
      await tellAdmins(tx, 'request.gone', poolId);
    }
    const theirs = tx
      .select({ id: poolMembers.poolId })
      .from(poolMembers)
      .where(eq(poolMembers.userId, userId));
    const joined = await tx
      .select({ id: pools.id })
      .from(pools)
      .where(inArray(pools.id, theirs))
      .orderBy(asc(pools.id))
      .for('no key update');
    await tx.delete(poolMembers).where(eq(poolMembers.userId, userId));
    const deleted: string[] = [];
    const passedOn: string[] = [];
    for (const { id } of joined) {
      if ((await tx.$count(poolMembers, eq(poolMembers.poolId, id))) === 0) {
        await tx.delete(pools).where(eq(pools.id, id));
        deleted.push(id);
        continue;
      }
      if (await passOnTheAdmin(tx, id)) {
        passedOn.push(id);
      }
      await tellPool(tx, 'member.left', id);
    }
    return { deleted, passedOn };
  });
}

export type PoolsRepository = ReturnType<typeof poolsRepository>;
export type OpenSeasonRow = Awaited<ReturnType<PoolsRepository['openSeasons']>>[number];
export type PoolRow = Awaited<ReturnType<PoolsRepository['list']>>[number];
export type PoolMemberRow = Awaited<ReturnType<PoolsRepository['members']>>[number];
export type PoolChangeRow = Awaited<ReturnType<PoolsRepository['changes']>>[number];
