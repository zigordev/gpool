import type { Database } from '@zigordev/events';
import { eq } from 'drizzle-orm';
import { drawBracket } from 'gpool-bracket';
import { pools } from '../../db/schema.ts';
import { bracketRepository } from '../bracket/repository.ts';
import { isWhole, knockoutOf, picksByMember, tournamentOf } from '../bracket/tree.ts';
import { tellPool } from '../pools/live.ts';
import { type LockedPool, lockPool } from '../pools/lock.ts';
import { bracketLines } from './bracket-lines.ts';
import { earnedBy } from './match-scores.ts';
import { type LedgerLine, poolsOf, poolsWith, scoringRepository } from './repository.ts';

export interface PoolsCount {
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

async function countScores(
  tx: Database,
  { id, rules }: LockedPool,
  matchId?: string
): Promise<boolean> {
  const repository = scoringRepository(tx, id);
  const played = await repository.playedPicks(matchId);
  const lines = played.flatMap(({ memberId, matchId, pick, score }): LedgerLine[] => {
    const earned = earnedBy(pick, score, rules.matchScores);
    return earned === undefined ? [] : [{ memberId, matchId, teamId: null, ...earned }];
  });
  return repository.settle({ game: 'match_scores', matchId }, lines);
}

async function countBrackets(tx: Database, { id, seasonId, rules }: LockedPool): Promise<boolean> {
  const { members, settle } = scoringRepository(tx, id);
  const repository = bracketRepository(tx);
  const { bracket: points } = rules;
  if (points === undefined || (await repository.isOpen(id))) {
    return settle({ game: 'bracket' }, []);
  }
  await repository.holdTree(seasonId);
  const season = await repository.tree(seasonId);
  if (!isWhole(season)) {
    return false;
  }
  const tournament = tournamentOf(season);
  const knockout = knockoutOf(season);
  const lines = [...picksByMember(await repository.picks(members))].flatMap(([memberId, picks]) =>
    bracketLines(drawBracket(tournament, picks), knockout, points).map((line) => ({
      memberId,
      ...line,
    }))
  );
  return settle({ game: 'bracket' }, lines);
}

async function countPool(tx: Database, poolId: string, matchId?: string): Promise<boolean> {
  const pool = await lockPool(tx, eq(pools.id, poolId));
  if (pool === undefined) {
    return false;
  }
  await tellPool(tx, 'standings.updated', poolId);
  const scoresChanged = await countScores(tx, pool, matchId);
  return (await countBrackets(tx, pool)) || scoresChanged;
}

async function countBracketsOf(tx: Database, poolId: string): Promise<boolean> {
  const pool = await lockPool(tx, eq(pools.id, poolId));
  if (pool === undefined || !(await countBrackets(tx, pool))) {
    return false;
  }
  await tellPool(tx, 'standings.updated', poolId);
  return true;
}

async function eachPool(
  db: Database,
  poolIds: readonly string[],
  count: (tx: Database, poolId: string) => Promise<boolean>
): Promise<PoolsCount> {
  const failures: PoolFailure[] = [];
  let changed = 0;
  for (const poolId of poolIds) {
    try {
      if (await db.transaction((tx) => count(tx, poolId))) {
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

export async function scoreMatch(db: Database, matchId: string): Promise<PoolsCount> {
  return eachPool(db, await poolsWith(db, matchId), (tx, poolId) => countPool(tx, poolId, matchId));
}

export async function scoreSeason(db: Database, seasonId: string): Promise<PoolsCount> {
  return eachPool(db, await poolsOf(db, seasonId), countBracketsOf);
}

export async function scorePool(db: Database, poolId: string): Promise<PoolCount> {
  return { changed: await db.transaction((tx) => countPool(tx, poolId)) };
}
