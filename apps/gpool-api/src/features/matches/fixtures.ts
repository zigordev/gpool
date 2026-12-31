import { keyOf, linesOf } from '../pasted-list.ts';
import type { Heading } from './headings.ts';
import type { Clock, Day } from './moments.ts';
import { type FindTeam, longestHeading, type Row, rowOf, type Side } from './rows.ts';

export interface Fixture {
  readonly line: number;
  readonly quote: string;
  readonly heading: Heading | undefined;
  readonly home: Side;
  readonly away: Side;
  readonly number: number | undefined;
  readonly startsWith: number | undefined;
  readonly kickOff: number;
  readonly isZoned: boolean;
}

export interface Gap {
  readonly line: number;
  readonly quote: string;
  readonly code: 'date_missing' | 'date_unknown' | 'time_missing';
}

export interface Stranger {
  readonly line: number;
  readonly side: Side;
}

interface Pair {
  readonly from: number;
  readonly to: number;
  readonly home: Side;
  readonly away: Side;
  readonly isSure: boolean;
  readonly heading: Heading | undefined;
}

interface Path {
  readonly cost: number;
  readonly clocks: readonly (number | undefined)[];
}

const widestGap = 5;
const costOfNone = 1000;

function canMeet(home: Side, away: Side, hasVersus: boolean): boolean {
  const teams = [home.team, away.team].filter((team) => team !== undefined);
  const areTwo = teams.length === 2 && (teams[0] !== teams[1] || teams[0] === null);
  return areTwo || (hasVersus && teams.length === 1);
}

function pairsOf(rows: readonly Row[]): Pair[] {
  const pairs: Pair[] = [];
  let heading: Heading | undefined;
  let open: { readonly from: number; readonly side: Side; readonly hasVersus: boolean } | undefined;
  for (const [at, row] of rows.entries()) {
    const { pair, first, last } = row;
    if (open !== undefined && row.clocks.length > 0 && rows[open.from]?.clocks.length !== 0) {
      open = undefined;
    }
    if (row.heading !== undefined) {
      heading = row.heading ?? undefined;
    }
    if (pair !== undefined) {
      const [home, away] = pair;
      const isSure = row.hasVersus || row.clocks.length > 0;
      pairs.push({ from: at, to: at, home, away, isSure, heading });
      open = undefined;
    } else if (row.isEmpty) {
      const isNear = open !== undefined && at - open.from < widestGap;
      open = isNear && open ? { ...open, hasVersus: open.hasVersus || row.hasVersus } : undefined;
    } else if (open && first && canMeet(open.side, first, open.hasVersus)) {
      const { from, side: home, hasVersus: isSure } = open;
      pairs.push({ from, to: at, home, away: first, isSure, heading });
      open = undefined;
    } else {
      open = last && { from: at, side: last, hasVersus: false };
    }
  }
  return pairs;
}

function clocksOf(rows: readonly Row[], pairs: readonly Pair[]): Path['clocks'] {
  const at = rows.flatMap(({ clocks }, index) => (clocks.length > 0 ? [index] : []));
  const free = at.filter((row) => !rows[row]?.keepsTime);
  let paths: readonly Path[] = [{ cost: 0, clocks: [] }];
  for (const [index, { from, to, isSure }] of pairs.entries()) {
    const previous = pairs[index - 1]?.to ?? -1;
    const next = pairs[index + 1]?.from ?? rows.length;
    const own = at.find((row) => row >= from && row <= to);
    const above = free.findLast((row) => row > previous && row < from && from - row < widestGap);
    const below = free.find((row) => row < next && row > to && row - to < widestGap);
    const choices =
      own === undefined
        ? [
            { clock: undefined, cost: isSure ? costOfNone : widestGap },
            { clock: above, cost: from - (above ?? 0) },
            { clock: below, cost: (below ?? 0) - to },
          ].filter(({ clock }, choice) => choice === 0 || clock !== undefined)
        : [{ clock: own, cost: 0 }];
    paths = choices.map(({ clock, cost }) => {
      const best = paths
        .filter(({ clocks }) => clock === undefined || clocks.at(-1) !== clock)
        .reduce((one, other) => (other.cost < one.cost ? other : one));
      return { cost: best.cost + cost, clocks: [...best.clocks, clock] };
    });
  }
  return paths.reduce((one, other) => (other.cost < one.cost ? other : one)).clocks;
}

function isInKnockout({ heading, home, away }: Pair): boolean {
  return heading?.stage === 'knockout' || (home.origin ?? away.origin) !== undefined;
}

function numbersOf(
  rows: readonly Row[],
  pairs: readonly Pair[]
): ReadonlyMap<number, number | undefined> {
  const inside = pairs.map(({ from, to }) => {
    const [number, ...others] = new Set(
      rows.slice(from, to + 1).flatMap((row) => row.number ?? [])
    );
    return others.length === 0 ? number : undefined;
  });
  if (inside.some((number) => number !== undefined)) {
    return new Map(inside.entries());
  }
  const alone = rows.flatMap(({ number, text }, at) =>
    number === undefined || text.length > longestHeading ? [] : [{ number, at }]
  );
  const ways = [
    (row: number) => pairs.findIndex(({ from }) => from > row),
    (row: number) => pairs.findLastIndex(({ to }) => to < row),
  ].map((pairBeside) => new Map(alone.map(({ number, at }) => [pairBeside(at), number])));
  const [numbers, ...others] = ways.filter((way) => {
    const isWhole = [true, false].every((isKnockout) => {
      const own = [...pairs.entries()].filter(([, pair]) => isInKnockout(pair) === isKnockout);
      return new Set(own.map(([at]) => way.has(at))).size < 2;
    });
    return isWhole && way.size === alone.length && !way.has(-1);
  });
  return numbers === undefined || others.length > 0 ? new Map() : numbers;
}

function kickOffOf(day: Day, clock: Clock, zone: string, season: string): number | undefined {
  const [, first, second] = /(\d{4})(?:\s*[-/–]\s*(\d{2,4}))?/.exec(season) ?? [];
  const isNextYear = second !== undefined && day.month < 7;
  const year = day.year ?? Number(first) + (isNextYear ? 1 : 0);
  try {
    const { hour, minute } = clock;
    return Temporal.PlainDateTime.from(
      { ...day, year, hour, minute },
      { overflow: 'reject' }
    ).toZonedDateTime(zone).epochMilliseconds;
  } catch {
    return undefined;
  }
}

function matchKeyOf({ home, away }: Pair): string {
  return [keyOf(home.quote), keyOf(away.quote)].sort().join(' - ');
}

export function fixturesIn(
  text: string,
  timeZone: string,
  season: string,
  find: FindTeam
): {
  readonly fixtures: readonly Fixture[];
  readonly strangers: readonly Stranger[];
  readonly gaps: readonly Gap[];
} {
  const rows = linesOf(text.replaceAll('🆚', ' vs ')).map((typed, at) =>
    rowOf(typed, at + 1, find)
  );
  const pairs = pairsOf(rows);
  const clocks = clocksOf(rows, pairs);
  const numbers = numbersOf(rows, pairs);
  const fixtures: Fixture[] = [];
  const gaps: (Gap & { readonly match: string })[] = [];
  const found = new Set<string>();

  for (const [index, pair] of pairs.entries()) {
    const { from, to, home, away, heading } = pair;
    const clockAt = clocks[index] ?? -1;
    const hasDay = ({ days }: Row) => days.length > 0;
    const inside = rows.slice(from, Math.max(to, clockAt) + 1).findIndex(hasDay);
    const dayAt = inside < 0 ? rows.slice(0, from).findLastIndex(hasDay) : from + inside;
    const day = rows[dayAt]?.days[0];
    const times = rows[clockAt]?.clocks ?? [];
    const clock = times.find(({ zone }) => zone !== undefined) ?? times[0];
    const quote = `${home.quote} - ${away.quote}`;
    const match = matchKeyOf(pair);
    if (day === undefined || clock === undefined) {
      if (pair.isSure && home.team !== undefined && away.team !== undefined) {
        const code = clock === undefined ? 'time_missing' : 'date_missing';
        gaps.push({ line: from + 1, quote, code, match });
      }
      continue;
    }
    const zone =
      clock.zone ?? rows.slice(0, clockAt + 1).findLast((row) => row.zone !== undefined)?.zone;
    const kickOff = kickOffOf(day, clock, zone ?? timeZone, season);
    if (kickOff === undefined) {
      gaps.push({ line: dayAt + 1, quote: rows[dayAt]?.text ?? '', code: 'date_unknown', match });
      continue;
    }
    found.add(match);
    fixtures.push({
      line: from + 1,
      quote,
      heading,
      home,
      away,
      number: numbers.get(index),
      startsWith: rows[from]?.startsWith,
      kickOff,
      isZoned: zone !== undefined,
    });
  }
  const strangers = [
    ...fixtures.flatMap(({ line, home, away }) =>
      [home, away].filter(({ team }) => team === undefined).map((side) => ({ line, side }))
    ),
    ...rows.flatMap(({ line, strangers: names }, at) =>
      clocks.includes(at) ? [] : names.map((side) => ({ line, side }))
    ),
  ];
  return { fixtures, strangers, gaps: gaps.filter(({ match }) => !found.has(match)) };
}
