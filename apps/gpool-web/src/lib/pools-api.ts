import { notFound } from 'next/navigation';
import { cache } from 'react';
import { found, isMissing } from './answers.ts';
import { requireUser, signedInUser } from './auth.ts';
import { getLogger } from './logger.ts';
import {
  type BracketPicks,
  type Invitation,
  type OpenSeason,
  type Pool,
  type PoolChange,
  type PoolChangesPage,
  type PoolMatch,
  type PoolMember,
  type PoolRequest,
  type PoolRound,
  type PoolRoundDetail,
  poolPath,
  type RuleSet,
  type Rules,
  type Standings,
} from './pools.ts';
import { serverApi } from './server-api.ts';

const most = 100;

interface Page<Item> {
  readonly items: readonly Item[];
  readonly nextCursor?: string | undefined;
}

interface PageQuery {
  readonly limit: number;
  readonly cursor?: string;
}

interface ChangesQuery extends PageQuery {
  readonly kind?: PoolChange['kind'];
}

async function everyItem<Item>(read: (query: PageQuery) => Promise<Page<Item>>): Promise<Item[]> {
  const items: Item[] = [];
  let query: PageQuery | undefined = { limit: most };
  while (query !== undefined) {
    const page: Page<Item> = await read(query);
    items.push(...page.items);
    query = page.nextCursor === undefined ? undefined : { limit: most, cursor: page.nextCursor };
  }
  return items;
}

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

export async function ruleSets(): Promise<RuleSet[]> {
  const api = await serverApi();
  return found(await api.GET('/api/v1/rule-sets'), 'the rule sets').items;
}

export async function rulesOf(poolId: string): Promise<Rules> {
  const api = await serverApi();
  const params = { path: { poolId } };
  return found(await api.GET('/api/v1/pools/{poolId}/rules', { params }), 'the rules');
}

export async function standingsOf(poolId: string): Promise<Standings> {
  const api = await serverApi();
  const params = { path: { poolId } };
  return found(await api.GET('/api/v1/pools/{poolId}/standings', { params }), 'the standings');
}

export async function roundsOf(poolId: string): Promise<PoolRound[]> {
  const api = await serverApi();
  const params = { path: { poolId } };
  return found(await api.GET('/api/v1/pools/{poolId}/rounds', { params }), 'the rounds').items;
}

export const roundOf = cache(
  async (poolId: string, roundId: string, memberId?: string): Promise<PoolRoundDetail> => {
    const api = await serverApi();
    const query = memberId === undefined ? {} : { memberId };
    const params = { path: { poolId, roundId }, query };
    return found(await api.GET('/api/v1/pools/{poolId}/rounds/{roundId}', { params }), 'the round');
  }
);

export async function bracketPicksOf(poolId: string): Promise<BracketPicks> {
  const api = await serverApi();
  const params = { path: { poolId } };
  return found(await api.GET('/api/v1/pools/{poolId}/bracket-picks', { params }), 'the bracket');
}

export async function matchOf(poolId: string, matchId: string): Promise<PoolMatch | undefined> {
  const api = await serverApi();
  const params = { path: { poolId, matchId } };
  const answer = await api.GET('/api/v1/pools/{poolId}/matches/{matchId}', { params });
  return isMissing(answer) ? undefined : found(answer, 'the match');
}

async function pageOfMembers(poolId: string, query: PageQuery) {
  const api = await serverApi();
  const params = { path: { poolId }, query };
  return found(await api.GET('/api/v1/pools/{poolId}/members', { params }), 'the members');
}

export async function membersOf(poolId: string, limit: number): Promise<PoolMember[]> {
  return (await pageOfMembers(poolId, { limit })).items;
}

export async function everyMemberOf(poolId: string): Promise<PoolMember[]> {
  return everyItem((query) => pageOfMembers(poolId, query));
}

export async function memberOf(poolId: string, memberId: string): Promise<PoolMember | undefined> {
  const api = await serverApi();
  const params = { path: { poolId, memberId } };
  const answer = await api.GET('/api/v1/pools/{poolId}/members/{memberId}', { params });
  return isMissing(answer) ? undefined : found(answer, 'the member');
}

export async function nextAdminOf(pool: Pool): Promise<PoolMember | undefined> {
  const passesOn = pool.role === 'admin' && pool.adminCount === 1 && pool.memberCount > 1;
  return passesOn ? (await membersOf(pool.id, 2)).find(({ you }) => !you) : undefined;
}

export async function requestsOf(poolId: string): Promise<PoolRequest[]> {
  const api = await serverApi();
  return everyItem(async (query) => {
    const params = { path: { poolId }, query };
    return found(await api.GET('/api/v1/pools/{poolId}/requests', { params }), 'the requests');
  });
}

export const invitationOf = cache(async (code: string): Promise<Invitation> => {
  const api = await serverApi();
  const answer = await api.GET('/api/v1/invitations', { params: { query: { code } } });
  return found(answer, 'the invitation').items[0] ?? notFound();
});

export async function changesOf(poolId: string, query: ChangesQuery): Promise<PoolChangesPage> {
  const api = await serverApi();
  const params = { path: { poolId }, query };
  return found(await api.GET('/api/v1/pools/{poolId}/changes', { params }), 'the changes');
}
