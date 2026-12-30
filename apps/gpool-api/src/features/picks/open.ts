import type { Database } from '@zigordev/events';
import { and, asc, eq, notExists, type SQL, type SQLWrapper, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { matches, poolMembers, rounds, scorePicks, stages } from '../../db/schema.ts';

interface Moment<Column extends SQLWrapper = SQLWrapper> {
  readonly kickOff: Column;
}

interface Pair {
  readonly homeTeamId: SQLWrapper;
  readonly awayTeamId: SQLWrapper;
}

const soonest = alias(matches, 'soonest');

export function locksAt<Column extends SQLWrapper>({ kickOff }: Moment<Column>): Column {
  return kickOff;
}

function hasTeams({ homeTeamId, awayTeamId }: Pair): SQL<boolean> {
  return sql<boolean>`num_nulls(${homeTeamId}, ${awayTeamId}) = 0`;
}

export function isOpen(match: Moment & Pair): SQL<boolean> {
  return sql<boolean>`(${locksAt(match)} > now() and ${hasTeams(match)})`;
}

export function currentRound(db: Database, seasonId: SQLWrapper): SQL<string | null> {
  const next = db
    .select({ id: soonest.roundId })
    .from(soonest)
    .innerJoin(rounds, eq(rounds.id, soonest.roundId))
    .innerJoin(stages, eq(stages.id, rounds.stageId))
    .where(and(eq(stages.seasonId, seasonId), isOpen(soonest)))
    .orderBy(asc(locksAt(soonest)), asc(stages.position), asc(rounds.position))
    .limit(1);
  return sql`${next}`;
}

export function openMatches(db: Database, roundId: SQLWrapper) {
  return db.$count(matches, and(eq(matches.roundId, roundId), isOpen(matches)));
}

export function missingPicks(db: Database, roundId: SQLWrapper) {
  const picked = db
    .select({ id: scorePicks.id })
    .from(scorePicks)
    .where(and(eq(scorePicks.matchId, matches.id), eq(scorePicks.memberId, poolMembers.id)));
  return db.$count(matches, and(eq(matches.roundId, roundId), isOpen(matches), notExists(picked)));
}
