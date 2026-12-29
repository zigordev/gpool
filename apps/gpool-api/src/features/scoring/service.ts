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

export interface PoolFailure {
  readonly poolId: string;
  readonly error: unknown;
}

export class PoolsNotScored extends Error {
  readonly failures: readonly PoolFailure[];

  constructor(failures: readonly PoolFailure[], pools: number) {
    super(`The points of ${failures.length} of ${pools} pools were not counted`);
    this.name = 'PoolsNotScored';
    this.failures = failures;
  }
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
  await tellPool(tx, 'standings.updated', where.poolId);
  const repository = scoringRepository(tx, where);
  const score = await repository.score();
  const lines = score === undefined ? [] : linesOf(await repository.picks(), score, pool.rules);
  if (isSame(lines, await repository.lines())) {
    return false;
  }
  await repository.replaceLines(lines);
  return true;
}

export async function scoreMatch(db: Database, matchId: string): Promise<Scored> {
  const poolIds = await poolsWith(db, matchId);
  const failures: PoolFailure[] = [];
  let changed = 0;
  for (const poolId of poolIds) {
    try {
      if (await db.transaction((tx) => scoreInPool(tx, { poolId, matchId }))) {
        changed += 1;
      }
    } catch (error) {
      failures.push({ poolId, error });
    }
  }
  if (failures.length > 0) {
    throw new PoolsNotScored(failures, poolIds.length);
  }
  return { pools: poolIds.length, changed };
}
