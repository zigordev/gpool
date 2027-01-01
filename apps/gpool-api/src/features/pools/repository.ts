import { isDeepStrictEqual } from 'node:util';
import { afterCursor, type CursorValue, keysetOrder, type SortDirection } from '@zigordev/api';
import type { Language } from '@zigordev/email';
import type { Database } from '@zigordev/events';
import { and, eq, gt, inArray, notExists, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import {
  competitions,
  matches,
  poolChangeKinds,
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
import { keepLocks } from '../picks/kept-locks.ts';
import { lockColumns, type PicksLock, toPicksLock } from '../picks/lock.ts';
import { isDue, missingPicks } from '../picks/open.ts';
import { rulesFor } from '../rules/ready-made.ts';
import { hasKnockout, knockoutRounds } from '../seasons/knockout.ts';
import { plannedMatches } from '../seasons/repository.ts';
import { tellPerson, tellPool } from './live.ts';
import { type LockedPool, lockPerson } from './lock.ts';
import { adminsOf, lockAsAdmin } from './membership.ts';
import type { CreatePool, PoolChange, PoolSettings } from './schemas.ts';
import { type NewShortId, newShortId } from './short-id.ts';

export interface Listing {
  readonly direction: SortDirection;
  readonly after: readonly CursorValue[] | undefined;
  readonly limit: number;
}

export interface Making {
  readonly language: Language;
  readonly checkPools: (poolsOfPerson: number) => void;
}

export interface Changing {
  readonly adminId: string;
  readonly checkLimit: (memberLimit: number, people: number) => void;
  readonly checkLock: (picksLock: PicksLock) => void;
}

type HistoryLine = Pick<
  typeof poolChanges.$inferInsert,
  'kind' | 'name' | 'memberLimit' | 'picksLock'
>;

const tries = 5;
const actors = alias(users, 'actors');
const subjects = alias(users, 'subjects');
const pinners = alias(users, 'pinners');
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
      adminCount: db.$count(poolMembers, adminsOf(pools.id)),
      inviteCode: pools.inviteCode,
      joining: pools.joining,
      memberLimit: pools.memberLimit,
      rules: pools.rules,
      picksLock: pools.picksLock,
      picksLockAt: pools.picksLockAt,
      requestCount: db.$count(poolRequests, eq(poolRequests.poolId, pools.id)),
      missingPicks: missingPicks(db, isDue(db, matches.roundId, pools), pools),
      memberId: poolMembers.id,
      role: poolMembers.role,
      joinedAt: poolMembers.createdAt,
      note: pools.note,
      noteBy: pinners.name,
      noteAt: pools.noteAt,
      createdAt: pools.createdAt,
      updatedAt: pools.updatedAt,
    })
    .from(poolMembers)
    .innerJoin(pools, eq(pools.id, poolMembers.poolId))
    .innerJoin(seasons, eq(seasons.id, pools.seasonId))
    .innerJoin(competitions, eq(competitions.id, seasons.competitionId))
    .leftJoin(pinners, eq(pinners.id, pools.noteBy));
}

export function memberRows(db: Database, userId: string) {
  return db
    .select({
      id: poolMembers.id,
      name: users.name,
      you: sql<boolean>`${poolMembers.userId} = ${userId}`,
      role: poolMembers.role,
      joinedAt: poolMembers.createdAt,
    })
    .from(poolMembers)
    .innerJoin(users, eq(users.id, poolMembers.userId));
}

export async function poolsOf(db: Database, userId: string): Promise<number> {
  const joined = await db.$count(poolMembers, eq(poolMembers.userId, userId));
  return joined + (await db.$count(poolRequests, eq(poolRequests.userId, userId)));
}

export async function peopleIn(db: Database, poolId: string): Promise<number> {
  const members = await db.$count(poolMembers, eq(poolMembers.poolId, poolId));
  return members + (await db.$count(poolRequests, eq(poolRequests.poolId, poolId)));
}

function historyOf(
  before: LockedPool,
  { name, joining, memberLimit, picksLock, note }: PoolSettings
): HistoryLine[] {
  const lines: HistoryLine[] = [];
  if (name !== undefined && name !== before.name) {
    lines.push({ kind: 'name_changed', name: { before: before.name, after: name } });
  }
  if (joining !== undefined && joining !== before.joining) {
    lines.push({ kind: `joining_${joining}` });
  }
  if (memberLimit !== undefined && memberLimit !== before.memberLimit) {
    const limits = { before: before.memberLimit, after: memberLimit };
    lines.push({ kind: 'limit_changed', memberLimit: limits });
  }
  if (picksLock !== undefined) {
    const locks = { before: toPicksLock(before), after: toPicksLock(lockColumns(picksLock)) };
    if (!isDeepStrictEqual(locks.before, locks.after)) {
      lines.push({ kind: 'lock_changed', picksLock: locks });
    }
  }
  if (note !== undefined && note !== before.note) {
    lines.push({ kind: note === null ? 'note_removed' : 'note_pinned' });
  }
  return lines;
}

function pinnedBy(adminId: string, note: string | null) {
  return note === null
    ? { note, noteBy: null, noteAt: null }
    : { note, noteBy: adminId, noteAt: sql`now()` };
}

export function poolsRepository(db: Database, shortId: NewShortId = newShortId) {
  async function insertPool(
    tx: Database,
    { name, seasonId, ruleSet }: CreatePool
  ): Promise<string> {
    const knockout = await knockoutRounds(tx, seasonId);
    const rules = rulesFor(ruleSet, knockout.length > 0);
    for (let left = tries; left > 0; left -= 1) {
      const [made] = await tx
        .insert(pools)
        .values({ name, seasonId, rules, shortId: shortId(), inviteCode: shortId() })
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
        .select({
          ...seasonColumns,
          hasKnockout: hasKnockout(db, seasons.id),
          createdAt: seasons.createdAt,
          updatedAt: seasons.updatedAt,
        })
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
    async find(poolId: string, userId: string) {
      const [pool] = await poolRows(db).where(
        and(eq(pools.id, poolId), eq(poolMembers.userId, userId))
      );
      return pool;
    },
    async create(
      pool: CreatePool,
      userId: string,
      { language, checkPools }: Making
    ): Promise<string> {
      return db.transaction(async (tx) => {
        await lockPerson(tx, userId);
        checkPools(await poolsOf(tx, userId));
        const poolId = await insertPool(tx, pool);
        await tx.insert(poolMembers).values({ poolId, userId, role: 'admin' });
        await tx.insert(poolChanges).values({ poolId, kind: 'pool_made', actorId: userId });
        await rememberLanguage(tx, userId, language);
        await tellPerson(tx, userId, 'pool.created', poolId);
        return poolId;
      });
    },
    async update(
      poolId: string,
      settings: PoolSettings,
      { adminId, checkLimit, checkLock }: Changing
    ): Promise<PoolChange['kind'][]> {
      const { name, joining, memberLimit, picksLock, note } = settings;
      return db.transaction(async (tx) => {
        const pool = await lockAsAdmin(tx, poolId, adminId);
        if (memberLimit !== undefined) {
          checkLimit(memberLimit, await peopleIn(tx, poolId));
        }
        const lines = historyOf(pool, settings);
        if (lines.length === 0) {
          return [];
        }
        const newLock = lines.find(({ kind }) => kind === 'lock_changed') && picksLock;
        if (newLock !== undefined) {
          checkLock(newLock);
          await keepLocks(tx, poolId);
        }
        const newNote = note === undefined || note === pool.note ? {} : pinnedBy(adminId, note);
        await tx
          .update(pools)
          .set({
            name,
            joining,
            memberLimit,
            ...(newLock && lockColumns(newLock)),
            ...newNote,
            updatedAt: sql`now()`,
          })
          .where(eq(pools.id, poolId));
        await tx
          .insert(poolChanges)
          .values(lines.map((line) => ({ ...line, poolId, actorId: adminId })));
        await tellPool(tx, 'pool.updated', poolId);
        return lines.map(({ kind }) => kind);
      });
    },
    async replaceInvitation(poolId: string, adminId: string): Promise<string> {
      return db.transaction(async (tx) => {
        await lockAsAdmin(tx, poolId, adminId);
        const code = await newInviteCode(tx, poolId);
        await tx.insert(poolChanges).values({ poolId, kind: 'link_replaced', actorId: adminId });
        await tellPool(tx, 'pool.updated', poolId);
        return code;
      });
    },
    async members(poolId: string, userId: string, { direction, after, limit }: Listing) {
      const columns = [poolMembers.createdAt, poolMembers.id] as const;
      return memberRows(db, userId)
        .where(and(eq(poolMembers.poolId, poolId), afterCursor(columns, direction, after)))
        .orderBy(...keysetOrder(columns, direction))
        .limit(limit + 1);
    },
    async changes(
      poolId: string,
      { direction, after, limit }: Listing,
      kinds: readonly PoolChange['kind'][] = poolChangeKinds
    ) {
      const columns = [poolChanges.createdAt, poolChanges.id] as const;
      return db
        .select({
          id: poolChanges.id,
          kind: poolChanges.kind,
          by: actors.name,
          about: subjects.name,
          rules: poolChanges.rules,
          name: poolChanges.name,
          memberLimit: poolChanges.memberLimit,
          picksLock: poolChanges.picksLock,
          createdAt: poolChanges.createdAt,
        })
        .from(poolChanges)
        .leftJoin(actors, eq(actors.id, poolChanges.actorId))
        .leftJoin(subjects, eq(subjects.id, poolChanges.subjectId))
        .where(
          and(
            eq(poolChanges.poolId, poolId),
            inArray(poolChanges.kind, kinds),
            afterCursor(columns, direction, after)
          )
        )
        .orderBy(...keysetOrder(columns, direction))
        .limit(limit + 1);
    },
  };
}

export type PoolsRepository = ReturnType<typeof poolsRepository>;
export type OpenSeasonRow = Awaited<ReturnType<PoolsRepository['openSeasons']>>[number];
export type PoolRow = Awaited<ReturnType<PoolsRepository['list']>>[number];
export type PoolMemberRow = Awaited<ReturnType<PoolsRepository['members']>>[number];
export type PoolChangeRow = Awaited<ReturnType<PoolsRepository['changes']>>[number];
