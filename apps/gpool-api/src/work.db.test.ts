import { randomUUID } from 'node:crypto';
import { createLogger } from '@zigordev/otel';
import { captureLogs } from '@zigordev/test/app';
import { useTestDatabase } from '@zigordev/test/postgres';
import { sql } from 'drizzle-orm';
import pg from 'pg';
import { PgBoss } from 'pg-boss';
import { expect, it } from 'vitest';
import { whileOpen } from '../test/locks.ts';
import { buildApp } from './app.ts';
import { readConfig } from './config.ts';
import { matchScoring } from './queues.ts';

const database = useTestDatabase();

function startApp() {
  return buildApp({
    config: readConfig({ OTEL_SERVICE_NAME: 'gpool-api', DATABASE_URL: database.url }),
    logger: createLogger({ service: 'gpool-api', destination: captureLogs() }),
    work: { pollingIntervalSeconds: 0.5 },
  });
}

async function sendJob(): Promise<void> {
  const boss = new PgBoss({ connectionString: database.url, migrate: false, supervise: false });
  await boss.start();
  await boss.send(matchScoring, { matchId: randomUUID() });
  await boss.stop();
}

async function ask(query: string): Promise<unknown[]> {
  const client = new pg.Client({ connectionString: database.url });
  await client.connect();
  const { rows } = await client.query(query);
  await client.end();
  return rows;
}

it('lets a job that runs end before the app is gone, and leaves no connection open', async () => {
  const app = await startApp();
  let closed: Promise<void> | undefined;

  await whileOpen(app, {
    before: (tx) => tx.execute(sql`LOCK TABLE matches`),
    calls: [sendJob],
    after: async (tx) => {
      closed = app.close();
      await tx.execute(sql`SELECT pg_sleep(0.5)`);
    },
  });
  await closed;

  expect(await ask('SELECT state, retry_count FROM pgboss.job')).toEqual([
    { state: 'completed', retry_count: 0 },
  ]);
  await expect
    .poll(() =>
      ask(`SELECT application_name FROM pg_stat_activity
        WHERE datname = current_database() AND backend_type = 'client backend' AND pid <> pg_backend_pid()`)
    )
    .toEqual([]);
});

it('does not start without its queues, and says how they are made', async () => {
  await ask("SELECT pgboss.delete_queue('match-scoring')");

  await expect(startApp()).rejects.toThrow(
    'The queues match-scoring do not exist: the migrate job makes them, so run it first'
  );
});
