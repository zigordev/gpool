import type { Database } from '@zigordev/events';
import { eq, sql } from 'drizzle-orm';
import { scorePicks } from '../../db/schema.ts';

export interface MatchTeams {
  readonly homeTeamId: string | null;
  readonly awayTeamId: string | null;
}

export interface TeamsChange {
  readonly matchId: string;
  readonly before: MatchTeams;
  readonly after: MatchTeams;
}

export function isSamePair(one: MatchTeams, other: MatchTeams): boolean {
  return one.homeTeamId === other.homeTeamId && one.awayTeamId === other.awayTeamId;
}

export async function fitPicksToTeams(
  tx: Database,
  { matchId, before, after }: TeamsChange
): Promise<void> {
  const ofMatch = eq(scorePicks.matchId, matchId);
  if (isSamePair(before, after)) {
    return;
  }
  if (isSamePair(before, { homeTeamId: after.awayTeamId, awayTeamId: after.homeTeamId })) {
    await tx
      .update(scorePicks)
      .set({
        homeGoals: sql`${scorePicks.awayGoals}`,
        awayGoals: sql`${scorePicks.homeGoals}`,
        updatedAt: sql`now()`,
      })
      .where(ofMatch);
    return;
  }
  await tx.delete(scorePicks).where(ofMatch);
}
