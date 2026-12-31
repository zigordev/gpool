import { originIn } from './origins.ts';
import { placeWildCards } from './wild-cards.ts';

export interface TeamGroup {
  readonly id: string;
  readonly name: string | null;
  readonly teamIds: readonly string[];
}

export interface TreeMatch {
  readonly id: string;
  readonly number: number | null;
  readonly homeOrigin: string | null;
  readonly awayOrigin: string | null;
  readonly homeTeamId: string | null;
  readonly awayTeamId: string | null;
}

export interface TournamentTree {
  readonly groups: readonly TeamGroup[];
  readonly matches: readonly TreeMatch[];
}

export interface GroupPick {
  readonly teamIds: readonly (string | null)[];
  readonly wildCard: boolean;
}

export interface BracketPicks {
  readonly groups: ReadonlyMap<string, GroupPick>;
  readonly winners: ReadonlyMap<string, string>;
}

export interface Tie {
  readonly home: string | null;
  readonly away: string | null;
  readonly winner: string | null;
}

export interface WildCards {
  readonly place: number;
  readonly count: number;
  readonly groupIds: readonly string[];
}

export interface Bracket {
  readonly orders: ReadonlyMap<string, readonly (string | null)[]>;
  readonly wildCards: WildCards | null;
  readonly ties: ReadonlyMap<string, Tie>;
}

interface Side {
  readonly sign: string | null;
  readonly teamId: string | null;
}

interface WildSide extends Side {
  readonly sign: string;
}

function sidesOf(match: TreeMatch): readonly [Side, Side] {
  return [
    { sign: match.homeOrigin, teamId: match.homeTeamId },
    { sign: match.awayOrigin, teamId: match.awayTeamId },
  ];
}

function isWild(side: Side): side is WildSide {
  const origin = side.sign === null ? undefined : originIn(side.sign);
  return origin?.from === 'group' && origin.groups.length > 1;
}

function orderOf({ teamIds }: TeamGroup, picked: readonly (string | null)[]): (string | null)[] {
  return teamIds.map((_, at) => {
    const teamId = picked[at] ?? null;
    return teamId !== null && teamIds.includes(teamId) && picked.indexOf(teamId) === at
      ? teamId
      : null;
  });
}

export function drawBracket({ groups, matches }: TournamentTree, picks: BracketPicks): Bracket {
  const orders = new Map(
    groups.map((group) => [group.id, orderOf(group, picks.groups.get(group.id)?.teamIds ?? [])])
  );
  const sides = new Map(matches.map((match) => [match.id, sidesOf(match)]));
  const wildSides = [...sides.values()].flat().filter(isWild);
  const wildGroups = groups.flatMap(({ id, name }) =>
    name !== null && picks.groups.get(id)?.wildCard ? [{ id, name }] : []
  );
  const placed = placeWildCards(
    wildSides.map(({ sign }) => sign),
    wildGroups.map(({ name }) => name)
  );
  const wildGroupOf = new Map<Side, string | undefined>(
    wildSides.map((side, slot) => [side, placed[slot]])
  );
  const ties = new Map<string, Tie>();
  const numbered = new Map<number, Tie>();

  function teamOn(side: Side): string | null {
    if (side.sign === null) {
      return side.teamId;
    }
    const origin = originIn(side.sign);
    if (origin.from === 'group') {
      const letter = wildGroupOf.has(side) ? wildGroupOf.get(side) : origin.groups[0];
      const group = letter && groups.find(({ name }) => name === letter);
      return (group && orders.get(group.id)?.[origin.place - 1]) || null;
    }
    const before = numbered.get(origin.match);
    if (before === undefined || before.winner === null || origin.from === 'winner') {
      return before?.winner ?? null;
    }
    return before.winner === before.home ? before.away : before.home;
  }

  for (const { id, number } of matches) {
    const [home = null, away = null] = (sides.get(id) ?? []).map(teamOn);
    const picked = picks.winners.get(id) ?? null;
    const tie = { home, away, winner: picked === home || picked === away ? picked : null };
    ties.set(id, tie);
    if (number !== null) {
      numbered.set(number, tie);
    }
  }
  const [first] = wildSides.map(({ sign }) => originIn(sign));
  const wildCards =
    first?.from === 'group'
      ? { place: first.place, count: wildSides.length, groupIds: wildGroups.map(({ id }) => id) }
      : null;
  return { orders, wildCards, ties };
}

export function openPlaces(order: readonly (string | null)[]): number {
  const open = order.filter((teamId) => teamId === null).length;
  return open > 1 ? open - 1 : open;
}

export function countPicks({ orders, wildCards, ties }: Bracket): {
  readonly needed: number;
  readonly missing: number;
} {
  const inGroups = [...orders.values()];
  const sum = (counts: readonly number[]) => counts.reduce((total, count) => total + count, 0);
  const wild = wildCards ?? { count: 0, groupIds: [] };
  return {
    needed:
      sum(inGroups.map((order) => openPlaces(order.map(() => null)))) + wild.count + ties.size,
    missing:
      sum(inGroups.map(openPlaces)) +
      Math.abs(wild.count - wild.groupIds.length) +
      [...ties.values()].filter(({ winner }) => winner === null).length,
  };
}
