import type { Database } from '@zigordev/events';
import { and, desc, eq, exists, isNotNull, isNull, type SQL, sql } from 'drizzle-orm';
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

function sumsOf(among?: SQL) {
  const pointsOf = (game: SQL) =>
    sql<number>`coalesce(sum(${ledgerLines.points}) filter (where ${and(game, among)}), 0)::int`;
  const linesFor = (rule: MatchScoreRule) =>
    sql<number>`count(*) filter (where ${and(eq(ledgerLines.rule, rule), among)})::int`;
  return {
    matchScores: pointsOf(isNull(ledgerLines.teamId)),
    bracket: pointsOf(isNotNull(ledgerLines.teamId)),
    exactScore: linesFor('exact_score'),
    goalDifference: linesFor('goal_difference'),
    outcome: linesFor('outcome'),
  };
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
        .select({
          id: rounds.id,
          kind: rounds.kind,
          position: rounds.position,
          stage: stages.position,
        })
        .from(pools)
        .innerJoin(stages, eq(stages.seasonId, pools.seasonId))
        .innerJoin(rounds, eq(rounds.stageId, stages.id))
        .where(and(eq(pools.id, poolId), exists(played)))
        .orderBy(desc(stages.position), desc(rounds.position))
        .limit(1);
      return round;
    },
    async tallies(poolId: string, userId: string, latest?: LatestRound) {
      const none = sql`false`;
      return db
        .select({
          id: poolMembers.id,
          name: users.name,
          you: sql<boolean>`${poolMembers.userId} = ${userId}`,
          overall: sumsOf(),
          round: sumsOf(latest === undefined ? none : eq(rounds.id, latest.id)),
          before: sumsOf(
            latest === undefined
              ? none
              : sql`(${stages.position}, ${rounds.position}) < (${latest.stage}, ${latest.position})`
          ),
        })
        .from(poolMembers)
        .innerJoin(users, eq(users.id, poolMembers.userId))
        .leftJoin(ledgerLines, eq(ledgerLines.memberId, poolMembers.id))
        .leftJoin(matches, eq(matches.id, ledgerLines.matchId))
        .leftJoin(rounds, eq(rounds.id, matches.roundId))
        .leftJoin(stages, eq(stages.id, rounds.stageId))
        .where(eq(poolMembers.poolId, poolId))
        .groupBy(poolMembers.id, users.id)
        .orderBy(poolMembers.createdAt, poolMembers.id);
    },
  };
}

export interface LatestRound {
  readonly id: string;
  readonly stage: number;
  readonly position: number;
}

export type StandingsRepository = ReturnType<typeof standingsRepository>;
export type TallyRow = Awaited<ReturnType<StandingsRepository['tallies']>>[number];
