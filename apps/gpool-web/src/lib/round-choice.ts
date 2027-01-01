import { type PoolRound, poolPath } from './pools.ts';

export interface RoundsPage {
  readonly at: string;
  readonly opensOn: 'current' | 'nearest';
  readonly leadsTo: 'openMatches' | 'knownMatches';
}

export const picksPage: RoundsPage = {
  at: '/picks',
  opensOn: 'current',
  leadsTo: 'openMatches',
};

export const matchesPage: RoundsPage = {
  at: '/matches',
  opensOn: 'nearest',
  leadsTo: 'knownMatches',
};

export function standingPage(memberId: string): RoundsPage {
  return { ...matchesPage, at: `/standings/${memberId}` };
}

export interface RoundsOfPool {
  readonly shortId: string;
  readonly rounds: readonly PoolRound[];
}

export interface LinkedRound {
  readonly round: PoolRound;
  readonly path: string;
}

export interface RoundChoice {
  readonly round: PoolRound | undefined;
  readonly named: PoolRound | undefined;
  readonly before: LinkedRound | undefined;
  readonly after: LinkedRound | undefined;
}

export interface NamedPath {
  readonly name: string;
  readonly path: string;
}

export function duePicks(rounds: readonly PoolRound[]): PoolRound[] {
  return rounds.filter(({ due, missingPicks }) => due && missingPicks > 0);
}

export function placeIn(round: string | string[] | undefined): number | undefined {
  return typeof round === 'string' && /^[1-9]\d?$/.test(round) ? Number(round) : undefined;
}

export function pathAt({ at }: Pick<RoundsPage, 'at'>, place: number | undefined): string {
  return place === undefined ? at : `${at}?round=${place}`;
}

export const bracketPage = { at: '/picks/bracket' } as const;

export function bracketPath(shortId: string, step = 1): string {
  return poolPath(shortId, pathAt(bracketPage, step === 1 ? undefined : step));
}

export function pathTo(
  page: RoundsPage,
  { shortId, rounds }: RoundsOfPool,
  { id }: Pick<PoolRound, 'id'>
): string {
  const at = rounds.findIndex((round) => round.id === id);
  const opensThere = rounds[at]?.[page.opensOn] ?? true;
  return poolPath(shortId, pathAt(page, opensThere ? undefined : at + 1));
}

export function chooseRound(
  page: RoundsPage,
  pool: RoundsOfPool,
  place: number | undefined
): RoundChoice {
  const { rounds } = pool;
  const named = place === undefined ? undefined : rounds[place - 1];
  const round = named ?? rounds.find((one) => one[page.opensOn]);
  const at = round === undefined ? rounds.length : rounds.indexOf(round);
  const leadsTo = (one: PoolRound) => one[page.leadsTo] > 0;
  const linked = (one: PoolRound | undefined): LinkedRound | undefined =>
    one && { round: one, path: pathTo(page, pool, one) };
  return {
    round,
    named,
    before: linked(rounds.slice(0, at).findLast(leadsTo)),
    after: linked(rounds.slice(at + 1).find(leadsTo)),
  };
}

export function pathsAround(
  { before, after }: Pick<RoundChoice, 'before' | 'after'>,
  nameOf: (round: PoolRound) => string
): { readonly before: NamedPath | undefined; readonly after: NamedPath | undefined } {
  const named = (to: LinkedRound | undefined) => to && { name: nameOf(to.round), path: to.path };
  return { before: named(before), after: named(after) };
}
