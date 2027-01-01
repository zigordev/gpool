import type { Database } from '@zigordev/events';
import { and, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm';
import {
  ledgerLines,
  type ledgerRules,
  matches,
  poolMembers,
  pools,
  results,
  rounds,
  scorePicks,
  stages,
} from '../../db/schema.ts';
import type { Game } from '../rules/schemas.ts';
import type { Score } from './match-scores.ts';

export interface PlayedPick {
  readonly memberId: string;
  readonly matchId: string;
  readonly pick: Score;
  readonly score: Score;
}

export interface LedgerLine {
  readonly memberId: string;
  readonly matchId: string;
  readonly teamId: string | null;
  readonly rule: (typeof ledgerRules)[number];
  readonly points: number;
}

export interface LedgerPart {
  readonly game: Game;
  readonly matchId?: string | undefined;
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

export async function poolsOf(db: Database, seasonId: string): Promise<string[]> {
  const found = await db
    .select({ id: pools.id })
    .from(pools)
    .where(eq(pools.seasonId, seasonId))
    .orderBy(pools.id);
  return found.map(({ id }) => id);
}

function isSame(lines: readonly LedgerLine[], others: readonly LedgerLine[]): boolean {
  const keyOf = ({ memberId, matchId, teamId, rule, points }: LedgerLine) =>
    `${memberId} ${matchId} ${teamId} ${rule} ${points}`;
  const known = new Set(others.map(keyOf));
  return lines.length === known.size && lines.every((line) => known.has(keyOf(line)));
}

export function scoringRepository(tx: Database, poolId: string) {
  const members = tx
    .select({ id: poolMembers.id })
    .from(poolMembers)
    .where(eq(poolMembers.poolId, poolId));

  function linesIn({ game, matchId }: LedgerPart) {
    return and(
      inArray(ledgerLines.memberId, members),
      game === 'bracket' ? isNotNull(ledgerLines.teamId) : isNull(ledgerLines.teamId),
      matchId === undefined ? undefined : eq(ledgerLines.matchId, matchId)
    );
  }

  return {
    members,
    async playedPicks(matchId?: string): Promise<PlayedPick[]> {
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
        .where(
          and(
            inArray(scorePicks.memberId, members),
            matchId === undefined ? undefined : eq(scorePicks.matchId, matchId)
          )
        );
    },
    async settle(part: LedgerPart, lines: readonly LedgerLine[]): Promise<boolean> {
      const before = await tx
        .select({
          memberId: ledgerLines.memberId,
          matchId: ledgerLines.matchId,
          teamId: ledgerLines.teamId,
          rule: ledgerLines.rule,
          points: ledgerLines.points,
        })
        .from(ledgerLines)
        .where(linesIn(part));
      if (isSame(lines, before)) {
        return false;
      }
      await tx.delete(ledgerLines).where(linesIn(part));
      for (let from = 0; from < lines.length; from += mostAtOnce) {
        await tx.insert(ledgerLines).values(lines.slice(from, from + mostAtOnce));
      }
      return true;
    },
  };
}
