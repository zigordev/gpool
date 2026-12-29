import type { Database } from '@zigordev/events';
import type { Logger } from '@zigordev/otel';
import { sql } from 'drizzle-orm';
import { type DrizzleTransactionLike, fromDrizzle, type PgBoss, type SendOptions } from 'pg-boss';
import { matchScoring } from '../../queues.ts';
import { PoolsNotScored, scoreMatch } from './service.ts';

export type ScoreLater = (tx: Database, matchId: string) => Promise<void>;

export interface ScoringOptions {
  readonly boss: PgBoss;
  readonly db: Database;
  readonly logger: Logger;
  readonly pollingIntervalSeconds: number;
}

interface ScoringJob {
  readonly matchId: string;
}

const retryLimit = 10;

const tries: SendOptions = {
  retryLimit,
  retryDelay: 5,
  retryBackoff: true,
  retryDelayMax: 300,
  expireInSeconds: 60,
};

export function scoreLaterWith(boss: PgBoss): ScoreLater {
  return async (tx, matchId) => {
    const job: ScoringJob = { matchId };
    const db = fromDrizzle(tx as DrizzleTransactionLike, sql);
    await boss.send(matchScoring, job, { ...tries, db });
  };
}

export async function startScoring(options: ScoringOptions): Promise<void> {
  const { boss, db, logger, pollingIntervalSeconds } = options;
  await boss.work<ScoringJob>(
    matchScoring,
    { pollingIntervalSeconds, burstWhenBatchFull: true },
    async (jobs) => {
      for (const { data, retryCount } of jobs) {
        const { matchId } = data;
        try {
          const scored = await scoreMatch(db, matchId);
          logger.info({ event: 'match.scored', matchId, ...scored });
        } catch (error) {
          const level = retryCount < retryLimit ? 'warn' : 'error';
          const failures = error instanceof PoolsNotScored ? error.failures : [{ error }];
          for (const failure of failures) {
            logger[level]({
              event: 'match.scoring_failed',
              matchId,
              attempt: retryCount + 1,
              ...failure,
            });
          }
          throw error;
        }
      }
    }
  );
}
