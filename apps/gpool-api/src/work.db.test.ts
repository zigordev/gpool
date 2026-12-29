import { createLogger } from '@zigordev/otel';
import { captureLogs } from '@zigordev/test/app';
import { useTestDatabase } from '@zigordev/test/postgres';
import pg from 'pg';
import { expect, it } from 'vitest';
import { buildApp } from './app.ts';
import { readConfig } from './config.ts';

const database = useTestDatabase();

it('does not start without its queues, and says how they are made', async () => {
  const client = new pg.Client({ connectionString: database.url });
  await client.connect();
  await client.query("SELECT pgboss.delete_queue('match-scoring')");
  await client.end();
  const config = readConfig({ OTEL_SERVICE_NAME: 'gpool-api', DATABASE_URL: database.url });
  const logger = createLogger({ service: 'gpool-api', destination: captureLogs() });

  await expect(buildApp({ config, logger })).rejects.toThrow(
    'The queues match-scoring do not exist: the migrate job makes them, so run it first'
  );
});
