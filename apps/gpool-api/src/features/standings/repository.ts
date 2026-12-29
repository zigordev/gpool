import type { Database } from '@zigordev/events';
import { and, desc, eq, exists, inArray, sql } from 'drizzle-orm';
import {
  ledgerLines,
  matches,
  poolMembers,
  pools,
  results,
  rounds,
  stages,
  users,
} from '../../db/schema.ts';
import type { MatchScoreRule } from '../scoring/match-scores.ts';

function linesFor(rule: MatchScoreRule) {
  return sql<number>`count(*) filter (where ${ledgerLines.rule} = ${rule})::int`;
}

export function standingsRepository(db: Database) {
  return {
    async latestRound(poolId: string) {
      const played = db
        .select({ id: results.id })
        .from(results)
        .innerJoin(matches, eq(matches.id, results.matchId))
        .where(eq(matches.roundId, rounds.id));
      const [round] = await db
        .select({ id: rounds.id, kind: rounds.kind, position: rounds.position })
        .from(pools)
        .innerJoin(stages, eq(stages.seasonId, pools.seasonId))
        .innerJoin(rounds, eq(rounds.stageId, stages.id))
        .where(and(eq(pools.id, poolId), exists(played)))
        .orderBy(desc(stages.position), desc(rounds.position))
        .limit(1);
      return round;
    },
    async tallies(poolId: string, userId: string, roundId?: string) {
      const matchesOfRound =
        roundId === undefined
          ? undefined
          : db.select({ id: matches.id }).from(matches).where(eq(matches.roundId, roundId));
      return db
        .select({
          id: poolMembers.id,
          name: users.name,
          you: sql<boolean>`${poolMembers.userId} = ${userId}`,
          points: sql<number>`coalesce(sum(${ledgerLines.points}), 0)::int`,
          exactScore: linesFor('exact_score'),
          goalDifference: linesFor('goal_difference'),
          outcome: linesFor('outcome'),
        })
        .from(poolMembers)
        .innerJoin(users, eq(users.id, poolMembers.userId))
        .leftJoin(
          ledgerLines,
          and(
            eq(ledgerLines.memberId, poolMembers.id),
            matchesOfRound && inArray(ledgerLines.matchId, matchesOfRound)
          )
        )
        .where(eq(poolMembers.poolId, poolId))
        .groupBy(poolMembers.id, users.id)
        .orderBy(poolMembers.createdAt, poolMembers.id);
    },
  };
}

export type StandingsRepository = ReturnType<typeof standingsRepository>;
export type TallyRow = Awaited<ReturnType<StandingsRepository['tallies']>>[number];
