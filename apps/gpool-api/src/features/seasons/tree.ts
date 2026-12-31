import { originIn } from '../matches/origins.ts';
import type { RoundKind } from './formats.ts';

export const treeFlaws = [
  'matches_missing',
  'number_missing',
  'number_twice',
  'origin_missing',
  'origin_unknown',
  'origin_twice',
  'goes_nowhere',
] as const;

export interface TreeGroup {
  readonly name: string | null;
  readonly teamCount: number;
}

export interface TreeRound {
  readonly id: string;
  readonly kind: RoundKind;
  readonly matchCount: number;
}

export interface TreeMatch {
  readonly id: string;
  readonly roundId: string;
  readonly number: number | null;
  readonly homeOrigin: string | null;
  readonly awayOrigin: string | null;
}

export interface Tree {
  readonly groups: readonly TreeGroup[];
  readonly rounds: readonly TreeRound[];
  readonly matches: readonly TreeMatch[];
}

export interface TreeFlaw {
  readonly code: (typeof treeFlaws)[number];
  readonly roundId: string;
  readonly matchId: string | null;
  readonly origin: string | null;
}

const lastRounds: readonly RoundKind[] = ['third_place', 'final'];
const placeOfOneGroup = /^\d.$/;
const placeOfSeveral = /^\d../;

function originsOf({ homeOrigin, awayOrigin }: TreeMatch): string[] {
  return [homeOrigin, awayOrigin].filter((origin) => origin !== null);
}

function areTwice<Value>(values: readonly Value[]): ReadonlySet<Value> {
  return new Set(values.filter((value, at) => values.indexOf(value) !== at));
}

function placesThatGoOn({ groups, matches }: Tree): string[] {
  const fixed = matches.flatMap(originsOf).filter((origin) => placeOfOneGroup.test(origin));
  return Array.from({ length: Math.floor(fixed.length / groups.length) }).flatMap((_, at) =>
    groups.map(({ name }) => `${at + 1}${name}`)
  );
}

export function flawsInTree(season: Tree): TreeFlaw[] {
  const { rounds, matches } = season;
  const groups = season.groups.filter(({ name }) => name !== null);
  const matchesOf = ({ id }: TreeRound) => matches.filter(({ roundId }) => roundId === id);
  const flaws: TreeFlaw[] = [];

  function isNumbered(round: TreeRound): boolean {
    const own = matchesOf(round);
    return own.length >= round.matchCount && own.every(({ number }) => number !== null);
  }

  function isThere(origin: string, round: TreeRound): boolean {
    const place = originIn(origin);
    if (place.from === 'group') {
      return place.groups.every((letter) =>
        groups.some(({ name, teamCount }) => name === letter && teamCount >= place.place)
      );
    }
    const before = rounds.slice(0, rounds.indexOf(round));
    const isKnown = before.flatMap(matchesOf).some(({ number }) => number === place.match);
    const isRight = (round.kind === 'third_place') === (place.from === 'loser');
    return isRight && (isKnown || !before.every(isNumbered));
  }

  const sides = rounds.flatMap((round) =>
    matchesOf(round).flatMap((match) =>
      originsOf(match).map((origin) => ({ match, origin, isKnown: isThere(origin, round) }))
    )
  );
  const known = sides.filter(({ isKnown }) => isKnown).map(({ origin }) => origin);
  const originsTwice = areTwice(known.filter((origin) => !placeOfSeveral.test(origin)));
  const numbersTwice = areTwice(matches.flatMap(({ number }) => number ?? []));

  for (const [at, round] of rounds.entries()) {
    const say = (code: TreeFlaw['code'], match?: TreeMatch, origin: string | null = null) =>
      flaws.push({ code, roundId: round.id, matchId: match?.id ?? null, origin });
    const own = matchesOf(round);
    const isDrawn = at === 0 && groups.length === 0;
    if (own.length < round.matchCount) {
      say('matches_missing');
    }
    for (const match of own) {
      if (match.number === null && !lastRounds.includes(round.kind)) {
        say('number_missing', match);
      }
      if (match.number !== null && numbersTwice.has(match.number)) {
        say('number_twice', match);
      }
      if (originsOf(match).length < 2 && !isDrawn) {
        say('origin_missing', match);
      }
      for (const { origin, isKnown } of sides.filter((side) => side.match === match)) {
        if (!isKnown || originsTwice.has(origin)) {
          say(isKnown ? 'origin_twice' : 'origin_unknown', match, origin);
        }
      }
    }
  }
  const [first] = rounds;
  if (flaws.length > 0 || first === undefined) {
    return flaws;
  }
  const places = groups.length === 0 ? [] : placesThatGoOn({ groups, rounds, matches });
  const winners = matches.filter(({ roundId }) =>
    rounds.some(({ id, kind }) => id === roundId && !lastRounds.includes(kind))
  );
  return [
    ...places.map((origin) => ({ roundId: first.id, matchId: null, origin })),
    ...winners.map(({ id, roundId, number }) => ({ roundId, matchId: id, origin: `W${number}` })),
  ]
    .filter(({ origin }) => !known.includes(origin))
    .map((nowhere) => ({ code: 'goes_nowhere', ...nowhere }));
}
