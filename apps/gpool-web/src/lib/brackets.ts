import {
  type Bracket,
  drawBracket,
  type GroupPick,
  openPlaces,
  originIn,
  type TournamentTree,
} from 'gpool-bracket';
import type { Entries, Entry } from './autosave.ts';
import { newerEntry, type ShownPick } from './picks.ts';
import type { BracketPicks, SavedGroupPick, SavedWinnerPick } from './pools.ts';

export type BracketTree = NonNullable<BracketPicks['tree']>;
export type TreeGroup = BracketTree['groups'][number];
export type TreeRound = BracketTree['rounds'][number];
export type TreeMatch = TreeRound['matches'][number];

export interface ReadyBracket extends BracketPicks {
  readonly tree: BracketTree;
}

export interface BracketEntries {
  readonly groups: Entries<GroupPick, SavedGroupPick>;
  readonly winners: Entries<string, SavedWinnerPick>;
}

type State = ShownPick['state'];

export interface ShownBracket extends Bracket {
  readonly states: ReadonlyMap<string, State>;
}

export function isReady(bracket: BracketPicks): bracket is ReadyBracket {
  return bracket.tree !== null;
}

export function teamsOf({ groups, rounds }: BracketTree): TreeGroup['teams'][number][] {
  const inMatches = rounds
    .flatMap(({ matches }) => matches)
    .flatMap(({ homeTeam, awayTeam }) => [homeTeam, awayTeam])
    .filter((team) => team !== null);
  return [...groups.flatMap(({ teams }) => teams), ...inMatches];
}

export function tournamentOf({ groups, rounds }: BracketTree): TournamentTree {
  return {
    groups: groups.map(({ id, name, teams }) => ({
      id,
      name,
      teamIds: teams.map((team) => team.id),
    })),
    matches: rounds
      .flatMap(({ matches }) => matches)
      .map(({ id, number, homeOrigin, awayOrigin, homeTeam, awayTeam }) => ({
        id,
        number,
        homeOrigin,
        awayOrigin,
        homeTeamId: homeTeam?.id ?? null,
        awayTeamId: awayTeam?.id ?? null,
      })),
  };
}

const noEntries: BracketEntries = { groups: new Map(), winners: new Map() };

export function shownBracket(
  { asOf, tree }: Pick<ReadyBracket, 'asOf' | 'tree'>,
  entries: BracketEntries = noEntries
): ShownBracket {
  const states = new Map<string, State>();

  function shown<Value, Answer extends SavedGroupPick | SavedWinnerPick>(
    id: string,
    pick: { readonly value: Value; readonly updatedAt: string } | null,
    entry: Entry<Value, Answer> | undefined
  ): [string, Value][] {
    const newer = newerEntry({ asOf, pick }, entry);
    states.set(id, newer?.state ?? (pick === null ? 'none' : 'saved'));
    const value = newer === undefined ? pick?.value : newer.value;
    return value === undefined ? [] : [[id, value]];
  }

  const groups = tree.groups.flatMap(({ id, pick }) =>
    shown(id, pick && { value: pick, updatedAt: pick.updatedAt }, entries.groups.get(id))
  );
  const winners = tree.rounds
    .flatMap(({ matches }) => matches)
    .flatMap(({ id, pick }) =>
      shown(id, pick && { value: pick.teamId, updatedAt: pick.updatedAt }, entries.winners.get(id))
    );
  const picks = { groups: new Map<string, GroupPick>(groups), winners: new Map(winners) };
  return { ...drawBracket(tournamentOf(tree), picks), states };
}

const byUrgency = ['unsaved', 'saving', 'saved'] as const satisfies readonly State[];

export function stateOfAll({ states }: Pick<ShownBracket, 'states'>): State {
  const all = new Set(states.values());
  return byUrgency.find((state) => all.has(state)) ?? 'none';
}

export function orderAfter(
  order: readonly (string | null)[],
  tapped: string,
  { teams }: Pick<TreeGroup, 'teams'>
): (string | null)[] {
  if (order.includes(tapped)) {
    return order.map((teamId) => (teamId === tapped ? null : teamId));
  }
  const next = order.with(order.indexOf(null), tapped);
  const [last, ...others] = teams.filter(({ id }) => !next.includes(id));
  return last === undefined || others.length > 0 ? next : next.map((teamId) => teamId ?? last.id);
}

export type Fate = 'through' | 'maybe' | 'out';

export function fatesIn({ rounds }: BracketTree): (group: string, place: number) => Fate {
  const origins = rounds
    .flatMap(({ matches }) => matches)
    .flatMap(({ homeOrigin, awayOrigin }) => [homeOrigin, awayOrigin])
    .flatMap((sign) => (sign === null ? [] : [originIn(sign)]));
  return (group, place) => {
    const ways = origins.filter(
      (origin) => origin.from === 'group' && origin.place === place && origin.groups.includes(group)
    );
    if (ways.length === 0) {
      return 'out';
    }
    return ways.some((way) => way.from === 'group' && way.groups.length === 1)
      ? 'through'
      : 'maybe';
  };
}

export interface RoundStep {
  readonly round: TreeRound;
  readonly cells: readonly (TreeMatch | null)[];
  readonly third?: TreeRound | undefined;
  readonly final?: TreeMatch | undefined;
}

export interface RoundSteps {
  readonly steps: readonly RoundStep[];
  readonly joined: boolean;
}

function cellsOf(rounds: readonly TreeRound[]): (TreeMatch | null)[][] | undefined {
  const numbered = new Map(
    rounds.flatMap(({ matches }) => matches).map((match) => [match.number, match])
  );
  const feederOf = (sign: string | null | undefined): TreeMatch | null => {
    const origin = sign == null ? undefined : originIn(sign);
    return origin?.from === 'winner' ? (numbered.get(origin.match) ?? null) : null;
  };
  let cells: (TreeMatch | null)[] = [...(rounds.at(-1)?.matches ?? [])];
  const columns = rounds
    .map(() => {
      const column = cells;
      cells = cells.flatMap((match) => [feederOf(match?.homeOrigin), feederOf(match?.awayOrigin)]);
      return column;
    })
    .reverse();
  const isWhole = rounds.every(({ matches }, at) => {
    const placed = columns[at]?.filter((match) => match !== null) ?? [];
    return placed.length === matches.length && placed.every((match) => matches.includes(match));
  });
  return isWhole ? columns : undefined;
}

export function roundStepsOf({ rounds }: Pick<BracketTree, 'rounds'>): RoundSteps {
  const third = rounds.find(({ kind }) => kind === 'third_place');
  const onward = rounds.filter((round) => round !== third);
  const columns = cellsOf(onward);
  const steps = onward.map((round, at): RoundStep => {
    const cells = columns?.[at] ?? round.matches;
    const matches = cells.filter((match) => match !== null);
    const step = { round: { ...round, matches }, cells };
    const [final, ...others] = matches;
    return at < onward.length - 1
      ? step
      : { ...step, third, final: others.length === 0 ? final : undefined };
  });
  return { steps, joined: columns !== undefined };
}

export function matchesIn({ round, third }: RoundStep): TreeMatch[] {
  return [...round.matches, ...(third?.matches ?? [])];
}

export function missingWinners(
  matches: readonly TreeMatch[],
  { ties }: Pick<Bracket, 'ties'>
): number {
  return matches.filter(({ id }) => ties.get(id)?.winner == null).length;
}

export function hasOpenSides(
  matches: readonly TreeMatch[],
  { ties }: Pick<Bracket, 'ties'>
): boolean {
  return matches.some(({ id }) => ties.get(id)?.home == null || ties.get(id)?.away == null);
}

export function comesFromGroups(matches: readonly TreeMatch[]): boolean {
  return matches
    .flatMap(({ homeOrigin, awayOrigin }) => [homeOrigin, awayOrigin])
    .some((sign) => sign !== null && originIn(sign).from === 'group');
}

export function missingPlaces({ orders }: Pick<Bracket, 'orders'>): number {
  return [...orders.values()].reduce((missing, order) => missing + openPlaces(order), 0);
}

export function missingWildCards({ wildCards }: Pick<Bracket, 'wildCards'>): number {
  return wildCards === null ? 0 : Math.abs(wildCards.count - wildCards.groupIds.length);
}

export function championIn(
  tree: BracketTree,
  { ties }: Pick<Bracket, 'ties'>
): TreeGroup['teams'][number] | undefined {
  const final = roundStepsOf(tree).steps.at(-1)?.final;
  const winner = final && ties.get(final.id)?.winner;
  return teamsOf(tree).find(({ id }) => id === winner);
}

export function firstUnfinished(tree: BracketTree, bracket: Bracket): number {
  const missing = [
    ...(tree.groups.length > 0 ? [missingPlaces(bracket) + missingWildCards(bracket)] : []),
    ...roundStepsOf(tree).steps.map((step) => missingWinners(matchesIn(step), bracket)),
  ];
  return (
    Math.max(
      missing.findIndex((count) => count > 0),
      0
    ) + 1
  );
}
