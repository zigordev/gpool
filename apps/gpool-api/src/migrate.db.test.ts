import { randomBytes, randomUUID } from 'node:crypto';
import { createLogger } from '@zigordev/otel';
import { captureLogs } from '@zigordev/test/app';
import { databaseUrl, useTestDatabase } from '@zigordev/test/postgres';
import pg from 'pg';
import { describe, expect, inject, it } from 'vitest';
import { runMigrations } from './migrate.ts';

const templateUrl = inject('postgresTemplateUrl');
const database = useTestDatabase();

function address(role: string, password: string, database: string): string {
  const url = new URL(templateUrl);
  url.username = role;
  url.password = password;
  url.pathname = `/${database}`;
  return url.toString();
}

describe('the migrate job', () => {
  it('makes the role and database of the app, migrates them, and ends with code 0', async () => {
    const name = `gpool_${randomUUID().replaceAll('-', '').slice(0, 10)}`;
    const password = randomBytes(18).toString('base64url');
    const logs = captureLogs();

    const code = await runMigrations({
      env: {
        OTEL_SERVICE_NAME: 'gpool-api-migrate',
        DATABASE_URL: address(name, password, name),
        DATABASE_ADMIN_URL: databaseUrl(templateUrl, 'postgres'),
      },
      logger: createLogger({ service: 'gpool-api-migrate', destination: logs }),
    });

    expect(code).toBe(0);
    expect(logs.find('migration.finished')).toEqual([
      expect.objectContaining({ applied: 22, total: 22 }),
    ]);
    const client = new pg.Client({ connectionString: address(name, password, name) });
    await client.connect();
    const { rows } = await client.query<{ tablename: string }>(
      "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename"
    );
    const queues = await client.query<{ name: string }>(
      'SELECT name FROM pgboss.queue ORDER BY name'
    );
    await client.end();
    expect(logs.events()).toEqual([
      'migration.started',
      'migration.role_created',
      'migration.database_created',
      'migration.finished',
      'migration.queues_ready',
    ]);
    expect(queues.rows.map((queue) => queue.name)).toEqual([
      'match-scoring',
      'pool-scoring',
      'season-scoring',
    ]);
    expect(rows.map((row) => row.tablename)).toEqual([
      'accounts',
      'competitions',
      'devices',
      'email_settings',
      'events_handled',
      'events_outbox',
      'group_picks',
      'groups',
      'ledger_lines',
      'matches',
      'passkeys',
      'players',
      'pool_changes',
      'pool_members',
      'pool_requests',
      'pools',
      'rate_limits',
      'results',
      'round_locks',
      'rounds',
      'score_picks',
      'seasons',
      'sessions',
      'stages',
      'teams',
      'two_factors',
      'users',
      'verifications',
      'winner_picks',
    ]);
  });

  it('ends with code 1 when it cannot reach the database, and says so', async () => {
    const logs = captureLogs();

    const code = await runMigrations({
      env: {
        OTEL_SERVICE_NAME: 'gpool-api-migrate',
        DATABASE_URL: 'postgresql://nobody:nothing@127.0.0.1:1/nothing',
      },
      logger: createLogger({ service: 'gpool-api-migrate', destination: logs }),
    });

    expect(code).toBe(1);
    expect(logs.events()).toEqual(['migration.started', 'migration.failed']);
  });

  it('ends with code 1 when it cannot make the queues, and says so', async () => {
    const logs = captureLogs();
    const client = new pg.Client({ connectionString: database.url });
    await client.connect();
    await client.query('DROP FUNCTION pgboss.create_queue');
    await client.end();

    const code = await runMigrations({
      env: { OTEL_SERVICE_NAME: 'gpool-api-migrate', DATABASE_URL: database.url },
      logger: createLogger({ service: 'gpool-api-migrate', destination: logs }),
    });

    expect(code).toBe(1);
    expect(logs.events()).toEqual(['migration.started', 'migration.finished', 'migration.failed']);
  });
});
