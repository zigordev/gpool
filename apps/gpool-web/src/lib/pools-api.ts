import { notFound } from 'next/navigation';
import { cache } from 'react';
import { found } from './answers.ts';
import { requireUser, signedInUser } from './auth.ts';
import { getLogger } from './logger.ts';
import {
  type OpenSeason,
  type Pool,
  type PoolChangesPage,
  type PoolMember,
  poolPath,
} from './pools.ts';
import { serverApi } from './server-api.ts';

const most = 100;

export const myPools = cache(async (): Promise<Pool[]> => {
  const api = await serverApi();
  const query = { limit: most };
  return found(await api.GET('/api/v1/pools', { params: { query } }), 'the pools').items;
});

export async function signedInPools(): Promise<Pool[]> {
  if ((await signedInUser()) === null) {
    return [];
  }
  try {
    return await myPools();
  } catch (error) {
    getLogger().warn({ event: 'api.unreachable', error });
    return [];
  }
}

export async function requirePool(shortId: string, place = ''): Promise<Pool> {
  await requireUser(poolPath(encodeURIComponent(shortId), place));
  return (await myPools()).find((pool) => pool.shortId === shortId) ?? notFound();
}

export async function openSeasons(): Promise<OpenSeason[]> {
  const api = await serverApi();
  const query = { limit: most };
  const answer = await api.GET('/api/v1/open-seasons', { params: { query } });
  return found(answer, 'the open seasons').items;
}

export async function membersOf(poolId: string, limit: number): Promise<PoolMember[]> {
  const api = await serverApi();
  const params = { path: { poolId }, query: { limit } };
  return found(await api.GET('/api/v1/pools/{poolId}/members', { params }), 'the members').items;
}

export interface ChangesQuery {
  readonly limit: number;
  readonly cursor?: string;
}

export async function changesOf(poolId: string, query: ChangesQuery): Promise<PoolChangesPage> {
  const api = await serverApi();
  const params = { path: { poolId }, query };
  return found(await api.GET('/api/v1/pools/{poolId}/changes', { params }), 'the changes');
}
