import type { Database } from '@zigordev/events';
import { and, eq, inArray, sql } from 'drizzle-orm';
import {
  ledgerLines,
  matches,
  poolMembers,
  pools,
  results,
  rounds,
  scorePicks,
  stages,
} from '../../db/schema.ts';
import type { Earned, Score } from './match-scores.ts';

export interface PoolMatch {
  readonly poolId: string;
  readonly matchId: string;
}

export interface ScorePick extends Score {
  readonly memberId: string;
}

export interface LedgerLine extends Earned {
  readonly memberId: string;
}

export async function poolsWith(db: Database, matchId: string): Promise<string[]> {
  const found = await db
    .select({ id: pools.id })
    .from(matches)
    .innerJoin(rounds, eq(rounds.id, matches.roundId))
    .innerJoin(stages, eq(stages.id, rounds.stageId))
    .innerJoin(pools, eq(pools.seasonId, stages.seasonId))
    .where(eq(matches.id, matchId))
    .orderBy(pools.id);
  return found.map(({ id }) => id);
}

export function scoringRepository(tx: Database, { poolId, matchId }: PoolMatch) {
  const members = tx
    .select({ id: poolMembers.id })
    .from(poolMembers)
    .where(eq(poolMembers.poolId, poolId));
  const theLines = and(eq(ledgerLines.matchId, matchId), inArray(ledgerLines.memberId, members));

  return {
    async score(): Promise<Score | undefined> {
      const [score] = await tx
        .select({
          home: sql<number>`coalesce(${results.homeGoalsAfterExtraTime}, ${results.homeGoals})`,
          away: sql<number>`coalesce(${results.awayGoalsAfterExtraTime}, ${results.awayGoals})`,
        })
        .from(results)
        .where(eq(results.matchId, matchId));
      return score;
    },
    async picks(): Promise<ScorePick[]> {
      return tx
        .select({
          memberId: scorePicks.memberId,
          home: scorePicks.homeGoals,
          away: scorePicks.awayGoals,
        })
        .from(scorePicks)
        .where(and(eq(scorePicks.matchId, matchId), inArray(scorePicks.memberId, members)));
    },
    async lines(): Promise<LedgerLine[]> {
      return tx
        .select({
          memberId: ledgerLines.memberId,
          rule: ledgerLines.rule,
          points: ledgerLines.points,
        })
        .from(ledgerLines)
        .where(theLines);
    },
    async replaceLines(lines: readonly LedgerLine[]): Promise<void> {
      await tx.delete(ledgerLines).where(theLines);
      if (lines.length > 0) {
        await tx.insert(ledgerLines).values(lines.map((line) => ({ ...line, matchId })));
      }
    },
  };
}
