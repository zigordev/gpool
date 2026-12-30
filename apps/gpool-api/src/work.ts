import type { Database } from '@zigordev/events';
import type { Logger } from '@zigordev/otel';
import { PgBoss } from 'pg-boss';
import type { Config } from './config.ts';
import {
  type ScoreLater,
  type ScorePoolLater,
  scoreLaterWith,
  scorePoolLaterWith,
  startScoring,
} from './features/scoring/queue.ts';
import { queues } from './queues.ts';

const stopTimeoutMs = 20_000;

export interface WorkTuning {
  readonly pollingIntervalSeconds?: number;
}

export interface WorkOptions extends WorkTuning {
  readonly config: Config;
  readonly logger: Logger;
  readonly db: Database;
}

export interface Work {
  readonly scoreLater: ScoreLater;
  readonly scorePoolLater: ScorePoolLater;
  start(): Promise<void>;
  stop(): Promise<void>;
}

async function assertQueues(boss: PgBoss): Promise<void> {
  const found = new Set((await boss.getQueues([...queues])).map(({ name }) => name));
  const missing = queues.filter((name) => !found.has(name));
  if (missing.length > 0) {
    throw new Error(
      `The queues ${missing.join(', ')} do not exist: the migrate job makes them, so run it first`
    );
  }
}

export function prepareWork(options: WorkOptions): Work {
  const { config, logger, db, pollingIntervalSeconds = 2 } = options;
  const boss = new PgBoss({
    connectionString: config.DATABASE_URL,
    max: 2,
    application_name: config.OTEL_SERVICE_NAME,
    migrate: false,
    schedule: false,
    openTelemetry: { propagateContext: true },
  });
  boss.on('error', (error) => {
    logger.error({ event: 'queue.failed', error });
  });
  boss.on('warning', ({ message }) => {
    logger.warn({ event: 'queue.warning', message });
  });
  return {
    scoreLater: scoreLaterWith(boss),
    scorePoolLater: scorePoolLaterWith(boss),
    start: async () => {
      await boss.start();
      await assertQueues(boss);
      await startScoring({ boss, db, logger, pollingIntervalSeconds });
    },
    stop: () => boss.stop({ graceful: true, timeout: stopTimeoutMs }),
  };
}
