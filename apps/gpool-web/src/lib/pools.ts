import type { operations } from 'gpool-api-client';
import type { AnswerOf } from './seasons.ts';

export type Pool = AnswerOf<operations['listPools']>['items'][number];
export type PicksLock = Pool['picksLock'];
export type PoolMember = AnswerOf<operations['listPoolMembers']>['items'][number];
export type PoolChangesPage = AnswerOf<operations['listPoolChanges']>;
export type PoolChange = PoolChangesPage['items'][number];
export type OpenSeason = AnswerOf<operations['listOpenSeasons']>['items'][number];
export type PoolRequest = AnswerOf<operations['listPoolRequests']>['items'][number];
export type Invitation = AnswerOf<operations['listInvitations']>['items'][number];
export type RuleSet = AnswerOf<operations['listRuleSets']>['items'][number];
export type Standings = AnswerOf<operations['getPoolStandings']>;
export type MovedStanding = Standings['members'][number];
export type Standing = Omit<MovedStanding, 'movement'>;
export type PoolRound = AnswerOf<operations['listPoolRounds']>['items'][number];
export type PoolRoundDetail = AnswerOf<operations['getPoolRound']>;
export type PickedMatch = PoolRoundDetail['matches'][number];
export type ScorePick = NonNullable<PickedMatch['pick']>;
export type Earned = NonNullable<PickedMatch['earned']>;
export type PoolMatch = AnswerOf<operations['getPoolMatch']>;
export type MemberPick = NonNullable<PoolMatch['picks']>[number];
export type SavedPick = AnswerOf<operations['saveScorePick']>;
export type BracketPicks = AnswerOf<operations['getBracketPicks']>;
export type SavedGroupPick = AnswerOf<operations['saveGroupPick']>;
export type SavedWinnerPick = AnswerOf<operations['saveWinnerPick']>;
export type Rules = RuleSet['rules'];
export type BracketPoints = NonNullable<Rules['bracket']>;
export type BracketLine = PoolRoundDetail['bracket'][number];

export const longestPoolName = 50;
export const longestNote = 500;
export const fewestPeople = 2;
export const mostPeople = 200;
export const shortestCode = 8;
export const ruleSetIds = [
  'classic',
  'simple',
  'four_three_two',
] as const satisfies readonly RuleSet['id'][];

export const lockRules = [
  'kick_off',
  'round_start',
  'date',
] as const satisfies readonly PicksLock['at'][];

export const lastPoolCookie = 'gpool.last-pool';

export function playsBracket({ games }: Pick<Pool, 'games'>): boolean {
  return games.includes('bracket');
}

export function rulesFor({ bracket, ...rules }: Rules, season: Pick<OpenSeason, 'games'>): Rules {
  return bracket !== undefined && playsBracket(season) ? { ...rules, bracket } : rules;
}

export function peopleIn({
  memberCount,
  requestCount,
}: Pick<Pool, 'memberCount' | 'requestCount'>): number {
  return memberCount + (requestCount ?? 0);
}

export function poolPath(shortId: string, place = ''): string {
  return `/p/${shortId}${place}`;
}

export function poolHome(shortId: string): string {
  return poolPath(shortId, '/matches');
}

export function poolMatchPath(shortId: string, matchId: string): string {
  return poolPath(shortId, `/matches/${matchId}`);
}

export function memberPath(shortId: string, memberId: string): string {
  return poolPath(shortId, `/members/${memberId}`);
}

export function shortIdIn(pathname: string): string | undefined {
  return /^\/p\/([^/]+)/.exec(pathname)?.[1];
}

export function codeIn(text: string): string {
  const linked = /\/join\?(?:[^#\s]*&)?code=([^&#\s]+)/i.exec(text)?.[1];
  return (linked ?? text).replaceAll(/%[0-9a-f]{2}|[^a-z0-9]/gi, '').toUpperCase();
}

export function joinPath(code: string): string {
  return `/join?code=${codeIn(code).replaceAll(/(.{4})(?=.)/g, '$1-')}`;
}
