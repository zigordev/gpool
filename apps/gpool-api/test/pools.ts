import { expect } from 'vitest';
import type { Pool } from '../src/features/pools/schemas.ts';
import type { Call } from './signed-in.ts';

export interface List<Item> {
  readonly items: Item[];
  readonly nextCursor?: string;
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
  name = 'Office pool'
): Promise<Pool> {
  const response = await person('POST', '/api/v1/pools', { name, seasonId });
  expect(response.statusCode).toBe(201);
  return response.json() as Pool;
}
