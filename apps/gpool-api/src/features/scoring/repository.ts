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

export interface ToCount {
  readonly poolId: string;
  readonly matchId?: string;
}

export interface PlayedPick {
  readonly memberId: string;
  readonly matchId: string;
  readonly pick: Score;
  readonly score: Score;
}

export interface LedgerLine extends Earned {
  readonly memberId: string;
  readonly matchId: string;
}

export const mostAtOnce = 1_000;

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

export function scoringRepository(tx: Database, { poolId, matchId }: ToCount) {
  const members = tx
    .select({ id: poolMembers.id })
    .from(poolMembers)
    .where(eq(poolMembers.poolId, poolId));

  function counted({ memberId, matchId: ofMatch }: typeof scorePicks | typeof ledgerLines) {
    return and(
      inArray(memberId, members),
      matchId === undefined ? undefined : eq(ofMatch, matchId)
    );
  }

  return {
    async playedPicks(): Promise<PlayedPick[]> {
      return tx
        .select({
          memberId: scorePicks.memberId,
          matchId: scorePicks.matchId,
          pick: { home: scorePicks.homeGoals, away: scorePicks.awayGoals },
          score: {
            home: sql<number>`coalesce(${results.homeGoalsAfterExtraTime}, ${results.homeGoals})`,
            away: sql<number>`coalesce(${results.awayGoalsAfterExtraTime}, ${results.awayGoals})`,
          },
        })
        .from(scorePicks)
        .innerJoin(results, eq(results.matchId, scorePicks.matchId))
        .where(counted(scorePicks));
    },
    async lines(): Promise<LedgerLine[]> {
      return tx
        .select({
          memberId: ledgerLines.memberId,
          matchId: ledgerLines.matchId,
          rule: ledgerLines.rule,
          points: ledgerLines.points,
        })
        .from(ledgerLines)
        .where(counted(ledgerLines));
    },
    async replaceLines(lines: readonly LedgerLine[]): Promise<void> {
      await tx.delete(ledgerLines).where(counted(ledgerLines));
      for (let from = 0; from < lines.length; from += mostAtOnce) {
        await tx.insert(ledgerLines).values(lines.slice(from, from + mostAtOnce));
      }
    },
  };
}
