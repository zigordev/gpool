import type { Database } from '@zigordev/events';
import { eq } from 'drizzle-orm';
import { pools } from '../../db/schema.ts';
import { tellPool } from '../pools/live.ts';
import { lockPool } from '../pools/lock.ts';
import type { Rules } from '../rules/schemas.ts';
import { earnedBy, type Score } from './match-scores.ts';
import {
  type LedgerLine,
  type PoolMatch,
  poolsWith,
  type ScorePick,
  scoringRepository,
} from './repository.ts';

export interface Scored {
  readonly pools: number;
  readonly changed: number;
}

function linesOf(
  picks: readonly ScorePick[],
  score: Score,
  { matchScores }: Rules
): readonly LedgerLine[] {
  return picks.flatMap(({ memberId, ...pick }) => {
    const earned = earnedBy(pick, score, matchScores);
    return earned === undefined ? [] : [{ memberId, ...earned }];
  });
}

function isSame(lines: readonly LedgerLine[], others: readonly LedgerLine[]): boolean {
  const keyOf = ({ memberId, rule, points }: LedgerLine) => `${memberId} ${rule} ${points}`;
  const known = new Set(others.map(keyOf));
  return lines.length === known.size && lines.every((line) => known.has(keyOf(line)));
}

async function scoreInPool(tx: Database, where: PoolMatch): Promise<boolean> {
  const pool = await lockPool(tx, eq(pools.id, where.poolId));
  if (pool === undefined) {
    return false;
  }
  const repository = scoringRepository(tx, where);
  const score = await repository.score();
  const lines = score === undefined ? [] : linesOf(await repository.picks(), score, pool.rules);
  if (isSame(lines, await repository.lines())) {
    return false;
  }
  await repository.replaceLines(lines);
  await tellPool(tx, 'standings.updated', where.poolId);
  return true;
}

export async function scoreMatch(db: Database, matchId: string): Promise<Scored> {
  const poolIds = await poolsWith(db, matchId);
  let changed = 0;
  for (const poolId of poolIds) {
    if (await db.transaction((tx) => scoreInPool(tx, { poolId, matchId }))) {
      changed += 1;
    }
  }
  return { pools: poolIds.length, changed };
}
