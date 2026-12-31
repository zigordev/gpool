import type { Database } from '@zigordev/events';
import { and, asc, eq, inArray, notExists, or, type SQL, type SQLWrapper, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { matches, poolMembers, roundLocks, rounds, scorePicks, stages } from '../../db/schema.ts';

interface Moment {
  readonly kickOff: SQLWrapper;
  readonly roundId: SQLWrapper;
}

interface Pair {
  readonly homeTeamId: SQLWrapper;
  readonly awayTeamId: SQLWrapper;
}

interface LockingPool {
  readonly id: SQLWrapper;
  readonly picksLock: SQLWrapper;
  readonly picksLockAt: SQLWrapper;
}

interface FollowingPool extends LockingPool {
  readonly seasonId: SQLWrapper;
}

const candidate = alias(matches, 'candidate');
const inRound = alias(matches, 'in_round');

export function locksAt({ kickOff, roundId }: Moment, pool: LockingPool): SQL<Date> {
  const kept = (column: SQLWrapper) =>
    sql`(select ${column} from ${roundLocks} where ${roundLocks.poolId} = ${pool.id} and ${roundLocks.roundId} = ${roundId})`;
  const firstKickOff = sql`(select min(${inRound.kickOff}) from ${matches} as ${inRound} where ${inRound.roundId} = ${roundId})`;
  return sql`least(${kickOff}, case coalesce(${kept(roundLocks.picksLock)}, ${pool.picksLock}) when 'round_start' then ${firstKickOff} when 'date' then coalesce(${kept(roundLocks.picksLockAt)}, ${pool.picksLockAt}) end)`.mapWith(
    matches.kickOff
  );
}

function hasTeams({ homeTeamId, awayTeamId }: Pair): SQL<boolean> {
  return sql<boolean>`num_nulls(${homeTeamId}, ${awayTeamId}) = 0`;
}

export function isOpen(match: Moment & Pair, pool: LockingPool): SQL<boolean> {
  return sql<boolean>`(${locksAt(match, pool)} > now() and ${hasTeams(match)})`;
}

export function hasLocked(match: Moment, pool: LockingPool): SQL<boolean> {
  return sql<boolean>`${locksAt(match, pool)} <= now()`;
}

interface Search {
  readonly value: SQLWrapper;
  readonly by: SQLWrapper;
  readonly among?: SQL;
}

function ofFirst<Value>(
  db: Database,
  seasonId: SQLWrapper,
  { value, by, among }: Search
): SQL<Value | null> {
  const first = db
    .select({ value: sql`${value}` })
    .from(candidate)
    .innerJoin(rounds, eq(rounds.id, candidate.roundId))
    .innerJoin(stages, eq(stages.id, rounds.stageId))
    .where(and(eq(stages.seasonId, seasonId), among))
    .orderBy(asc(by), asc(stages.position), asc(rounds.position), asc(candidate.id))
    .limit(1);
  return sql`${first}`;
}

export function currentRound(db: Database, pool: FollowingPool): SQL<string | null> {
  return ofFirst(db, pool.seasonId, {
    value: candidate.roundId,
    by: locksAt(candidate, pool),
    among: isOpen(candidate, pool),
  });
}

export function nearestRound(db: Database, seasonId: SQLWrapper): SQL<string | null> {
  const distance = sql`abs(extract(epoch from ${candidate.kickOff} - now()))`;
  return ofFirst(db, seasonId, { value: candidate.roundId, by: distance });
}

export function firstMatch(db: Database, seasonId: SQLWrapper): SQL<string | null> {
  return ofFirst(db, seasonId, { value: candidate.id, by: candidate.kickOff });
}

export function bracketLocksAt(db: Database, pool: FollowingPool): SQL<Date | null> {
  return ofFirst(db, pool.seasonId, {
    value: locksAt(candidate, pool),
    by: candidate.kickOff,
  }).mapWith(matches.kickOff);
}

export function isBracketOpen(db: Database, pool: FollowingPool): SQL<boolean> {
  return sql<boolean>`coalesce(${bracketLocksAt(db, pool)} > now(), true)`;
}

export function isDue(db: Database, roundId: SQLWrapper, pool: FollowingPool): SQL<boolean> {
  const place = sql<number>`rank() over (order by ${locksAt(candidate, pool)})`;
  const open = db
    .select({ roundId: candidate.roundId, place: place.as('place') })
    .from(candidate)
    .innerJoin(rounds, eq(rounds.id, candidate.roundId))
    .innerJoin(stages, eq(stages.id, rounds.stageId))
    .where(and(eq(stages.seasonId, pool.seasonId), isOpen(candidate, pool)))
    .as('open_matches');
  const due = db
    .select({ roundId: open.roundId })
    .from(open)
    .where(or(eq(open.place, 1), eq(pool.picksLock, 'date')));
  return sql<boolean>`${inArray(roundId, due)}`;
}

export function knownMatches(db: Database, roundId: SQLWrapper) {
  return db.$count(matches, eq(matches.roundId, roundId));
}

export function openMatches(db: Database, roundId: SQLWrapper, pool: LockingPool) {
  return db.$count(matches, and(eq(matches.roundId, roundId), isOpen(matches, pool)));
}

export function missingPicks(db: Database, among: SQL, pool: LockingPool) {
  const picked = db
    .select({ id: scorePicks.id })
    .from(scorePicks)
    .where(and(eq(scorePicks.matchId, matches.id), eq(scorePicks.memberId, poolMembers.id)));
  return db.$count(matches, and(among, isOpen(matches, pool), notExists(picked)));
}
