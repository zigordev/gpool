import type { operations } from 'gpool-api-client';
import type { AnswerOf } from './seasons.ts';

export type Pool = AnswerOf<operations['listPools']>['items'][number];
export type PoolMember = AnswerOf<operations['listPoolMembers']>['items'][number];
export type PoolChangesPage = AnswerOf<operations['listPoolChanges']>;
export type PoolChange = PoolChangesPage['items'][number];
export type OpenSeason = AnswerOf<operations['listOpenSeasons']>['items'][number];

export const longestPoolName = 50;

export const lastPoolCookie = 'gpool.last-pool';

export function poolPath(shortId: string, place = ''): string {
  return `/p/${shortId}${place}`;
}

export function shortIdIn(pathname: string): string | undefined {
  return /^\/p\/([^/]+)/.exec(pathname)?.[1];
}
