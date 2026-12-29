import { sql } from 'drizzle-orm';
import { expect } from 'vitest';
import type { App } from '../src/app.ts';
import type { Pool, PoolChange, PoolMember } from '../src/features/pools/schemas.ts';
import type { RuleSetId } from '../src/features/rules/schemas.ts';
import type { Call } from './signed-in.ts';

export interface List<Item> {
  readonly items: Item[];
  readonly nextCursor?: string;
}

export interface Crowded {
  readonly userId: string;
  readonly seasonId: string;
  readonly count: number;
}

export async function read<Answer>(person: Call, url: string): Promise<Answer> {
  const response = await person('GET', url);
  expect(response.statusCode).toBe(200);
  return response.json() as Answer;
}

export async function idOf(person: Call): Promise<string> {
  return (await read<{ readonly id: string }>(person, '/api/v1/me')).id;
}

export async function makePool(
  person: Call,
  seasonId: string,
  name = 'Office pool',
  ruleSet?: RuleSetId
): Promise<Pool> {
  const response = await person('POST', '/api/v1/pools', { name, seasonId, ruleSet });
  expect(response.statusCode).toBe(201);
  return response.json() as Pool;
}

export async function historyOf(
  person: Call,
  { id }: Pool
): Promise<Pick<PoolChange, 'kind' | 'by' | 'about'>[]> {
  const { items } = await read<List<PoolChange>>(person, `/api/v1/pools/${id}/changes`);
  return items.map(({ kind, by, about }) => ({ kind, by, about }));
}

export async function rolesIn(
  person: Call,
  { id }: Pool
): Promise<(readonly [string, PoolMember['role']])[]> {
  const { items } = await read<List<PoolMember>>(person, `/api/v1/pools/${id}/members`);
  return items.map(({ name, role }) => [name, role] as const);
}

export async function poolsWithoutAdmin({ db }: Pick<App, 'db'>): Promise<number> {
  const { rows } = await db.execute(sql`
    SELECT count(*)::int AS lost FROM pools
    WHERE NOT EXISTS (
      SELECT FROM pool_members WHERE pool_id = pools.id AND role = 'admin'
    )
  `);
  return rows[0]?.lost as number;
}

export async function putInPools(
  { db }: Pick<App, 'db'>,
  { userId, seasonId, count }: Crowded
): Promise<void> {
  await db.execute(sql`
    WITH made AS (
      INSERT INTO pools (short_id, name, season_id)
      SELECT 'full-' || number, 'Pool ' || number, ${seasonId}::uuid
      FROM generate_series(1, ${count}) AS number
      RETURNING id
    )
    INSERT INTO pool_members (pool_id, user_id, role)
    SELECT id, ${userId}::uuid, 'member' FROM made
  `);
}
