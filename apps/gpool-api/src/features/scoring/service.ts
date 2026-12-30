import type { Database } from '@zigordev/events';
import { eq } from 'drizzle-orm';
import { pools } from '../../db/schema.ts';
import { tellPool } from '../pools/live.ts';
import { lockPool } from '../pools/lock.ts';
import type { Rules } from '../rules/schemas.ts';
import { earnedBy } from './match-scores.ts';
import {
  type LedgerLine,
  type PlayedPick,
  poolsWith,
  scoringRepository,
  type ToCount,
} from './repository.ts';

export interface MatchCount {
  readonly pools: number;
  readonly changed: number;
}

export interface PoolCount {
  readonly changed: boolean;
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
  playedPicks: readonly PlayedPick[],
  { matchScores }: Rules
): readonly LedgerLine[] {
  return playedPicks.flatMap(({ memberId, matchId, pick, score }) => {
    const earned = earnedBy(pick, score, matchScores);
    return earned === undefined ? [] : [{ memberId, matchId, ...earned }];
  });
}

function isSame(lines: readonly LedgerLine[], others: readonly LedgerLine[]): boolean {
  const keyOf = ({ memberId, matchId, rule, points }: LedgerLine) =>
    `${memberId} ${matchId} ${rule} ${points}`;
  const known = new Set(others.map(keyOf));
  return lines.length === known.size && lines.every((line) => known.has(keyOf(line)));
}

async function count(tx: Database, what: ToCount): Promise<boolean> {
  const pool = await lockPool(tx, eq(pools.id, what.poolId));
  if (pool === undefined) {
    return false;
  }
  await tellPool(tx, 'standings.updated', what.poolId);
  const repository = scoringRepository(tx, what);
  const lines = linesOf(await repository.playedPicks(), pool.rules);
  if (isSame(lines, await repository.lines())) {
    return false;
  }
  await repository.replaceLines(lines);
  return true;
}

export async function scoreMatch(db: Database, matchId: string): Promise<MatchCount> {
  const poolIds = await poolsWith(db, matchId);
  const failures: PoolFailure[] = [];
  let changed = 0;
  for (const poolId of poolIds) {
    try {
      if (await db.transaction((tx) => count(tx, { poolId, matchId }))) {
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

export async function scorePool(db: Database, poolId: string): Promise<PoolCount> {
  return { changed: await db.transaction((tx) => count(tx, { poolId })) };
}
