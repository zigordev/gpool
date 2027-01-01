import type { Database } from '@zigordev/events';
import type { Logger } from '@zigordev/otel';
import { sql } from 'drizzle-orm';
import { type DrizzleTransactionLike, fromDrizzle, type PgBoss, type SendOptions } from 'pg-boss';
import { matchScoring, poolScoring, seasonScoring } from '../../queues.ts';
import { PoolsNotScored, scoreMatch, scorePool, scoreSeason } from './service.ts';

export interface ScoreLater {
  match(tx: Database, matchId: string): Promise<void>;
  pool(tx: Database, poolId: string): Promise<void>;
  season(tx: Database, seasonId: string): Promise<void>;
}

export interface ScoringOptions {
  readonly boss: PgBoss;
  readonly db: Database;
  readonly logger: Logger;
  readonly pollingIntervalSeconds: number;
}

interface MatchJob {
  readonly matchId: string;
}

interface PoolJob {
  readonly poolId: string;
}

interface SeasonJob {
  readonly seasonId: string;
}

interface Counting<Job> {
  readonly queue: string;
  readonly counted: string;
  readonly failed: string;
  readonly count: (job: Job) => Promise<object>;
}

const retryLimit = 10;

const tries: SendOptions = {
  retryLimit,
  retryDelay: 5,
  retryBackoff: true,
  retryDelayMax: 300,
  expireInSeconds: 60,
};

async function send(boss: PgBoss, tx: Database, queue: string, job: object): Promise<void> {
  const db = fromDrizzle(tx as DrizzleTransactionLike, sql);
  await boss.send(queue, job, { ...tries, db });
}

export function scoreLaterWith(boss: PgBoss): ScoreLater {
  return {
    match: (tx, matchId) => send(boss, tx, matchScoring, { matchId } satisfies MatchJob),
    pool: (tx, poolId) => send(boss, tx, poolScoring, { poolId } satisfies PoolJob),
    season: (tx, seasonId) => send(boss, tx, seasonScoring, { seasonId } satisfies SeasonJob),
  };
}

async function work<Job extends object>(
  { boss, logger, pollingIntervalSeconds }: ScoringOptions,
  { queue, counted, failed, count }: Counting<Job>
): Promise<void> {
  await boss.work<Job>(
    queue,
    { pollingIntervalSeconds, burstWhenBatchFull: true },
    async (jobs) => {
      for (const { data, retryCount } of jobs) {
        try {
          logger.info({ event: counted, ...data, ...(await count(data)) });
        } catch (error) {
          const level = retryCount < retryLimit ? 'warn' : 'error';
          const failures = error instanceof PoolsNotScored ? error.failures : [{ error }];
          for (const failure of failures) {
            logger[level]({ event: failed, ...data, attempt: retryCount + 1, ...failure });
          }
          throw error;
        }
      }
    }
  );
}

export async function startScoring(options: ScoringOptions): Promise<void> {
  const { db } = options;
  await work<MatchJob>(options, {
    queue: matchScoring,
    counted: 'match.scored',
    failed: 'match.scoring_failed',
    count: ({ matchId }) => scoreMatch(db, matchId),
  });
  await work<PoolJob>(options, {
    queue: poolScoring,
    counted: 'pool.scored',
    failed: 'pool.scoring_failed',
    count: ({ poolId }) => scorePool(db, poolId),
  });
  await work<SeasonJob>(options, {
    queue: seasonScoring,
    counted: 'season.scored',
    failed: 'season.scoring_failed',
    count: ({ seasonId }) => scoreSeason(db, seasonId),
  });
}
