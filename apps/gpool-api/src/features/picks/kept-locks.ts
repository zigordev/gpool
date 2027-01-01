import type { Database } from '@zigordev/events';
import { and, eq, exists, lte, or, sql } from 'drizzle-orm';
import {
  groupPicks,
  matches,
  poolMembers,
  pools,
  roundLocks,
  rounds,
  scorePicks,
  stages,
  winnerPicks,
} from '../../db/schema.ts';
import { firstMatch, locksAt } from './open.ts';

function hasBracket(tx: Database, picks: typeof groupPicks | typeof winnerPicks) {
  return exists(
    tx
      .select({ id: picks.id })
      .from(picks)
      .innerJoin(poolMembers, eq(poolMembers.id, picks.memberId))
      .where(eq(poolMembers.poolId, pools.id))
  );
}

export async function keepLocks(tx: Database, poolId: string): Promise<void> {
  const soon = sql`clock_timestamp() + interval '1 minute'`;
  const picked = tx
    .select({ id: scorePicks.id })
    .from(scorePicks)
    .innerJoin(poolMembers, eq(poolMembers.id, scorePicks.memberId))
    .where(and(eq(scorePicks.matchId, matches.id), eq(poolMembers.poolId, pools.id)));
  const pickedFor = or(
    exists(picked),
    and(
      eq(matches.id, firstMatch(tx, pools.seasonId)),
      or(hasBracket(tx, groupPicks), hasBracket(tx, winnerPicks))
    )
  );
  const begun = await tx
    .selectDistinct({
      poolId: pools.id,
      roundId: matches.roundId,
      picksLock: pools.picksLock,
      picksLockAt: pools.picksLockAt,
    })
    .from(pools)
    .innerJoin(stages, eq(stages.seasonId, pools.seasonId))
    .innerJoin(rounds, eq(rounds.stageId, stages.id))
    .innerJoin(matches, eq(matches.roundId, rounds.id))
    .where(
      and(
        eq(pools.id, poolId),
        or(lte(matches.kickOff, soon), and(lte(locksAt(matches, pools), soon), pickedFor))
      )
    );
  if (begun.length > 0) {
    await tx.insert(roundLocks).values(begun).onConflictDoNothing();
  }
}
