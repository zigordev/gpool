import type { Fixture } from './fixtures.ts';
import {
  type BrokenRule,
  meetingOf,
  type PlannedMatch,
  roundsOf,
  ruleBrokenBy,
  type SeasonPlan,
  type SeasonRound,
  type Sides,
  teamsIn,
} from './rules.ts';

export interface KnownMatch extends PlannedMatch {
  readonly id: string;
  readonly hasResult: boolean;
}

export interface SeasonSoFar extends SeasonPlan {
  readonly name: string;
  readonly matches: readonly KnownMatch[];
}

export interface Refusal {
  readonly fixture: Fixture;
  readonly rule: BrokenRule | 'round_unknown';
}

export interface Calendar {
  readonly matches: PlannedMatch[];
  readonly unchanged: number;
  readonly refusals: Refusal[];
}

interface Entry {
  readonly fixture: Fixture;
  readonly sides: Sides;
  readonly number: number | null;
  readonly rounds: readonly SeasonRound[];
}

type Timed = Pick<PlannedMatch, 'kickOff'>;

const matchesNobodyNames = 2;
const changeable = [
  'homeTeamId',
  'awayTeamId',
  'homeOrigin',
  'awayOrigin',
  'number',
  'kickOff',
] as const;

function sidesOf({ home, away }: Fixture): Sides {
  return {
    homeTeamId: home.team?.id ?? null,
    awayTeamId: away.team?.id ?? null,
    homeOrigin: home.origin ?? null,
    awayOrigin: away.origin ?? null,
  };
}

function turned({ homeTeamId, awayTeamId, homeOrigin, awayOrigin }: Sides): Sides {
  return {
    homeTeamId: awayTeamId,
    awayTeamId: homeTeamId,
    homeOrigin: awayOrigin,
    awayOrigin: homeOrigin,
  };
}

function likenessOf(one: Sides, other: Sides): number {
  const isSame = (side: keyof Sides) => one[side] !== null && one[side] === other[side];
  const teams = (['homeTeamId', 'awayTeamId'] as const).filter(isSame);
  const origins = (['homeOrigin', 'awayOrigin'] as const).filter(isSame);
  return teams.length * 3 + origins.length;
}

function originsOf({ homeOrigin, awayOrigin }: Sides): string | undefined {
  return homeOrigin === null || awayOrigin === null
    ? undefined
    : [homeOrigin, awayOrigin].sort().join(' ');
}

function byKickOff(one: Timed, other: Timed): number {
  return one.kickOff - other.kickOff;
}

function withoutTwins(fixtures: readonly Fixture[]): Fixture[] {
  const once = new Map<string, Fixture>();
  for (const fixture of fixtures) {
    const key = `${fixture.kickOff} ${meetingOf(sidesOf(fixture)) ?? fixture.quote}`;
    const twin = once.get(key) ?? fixture;
    once.set(key, { ...twin, number: twin.number ?? fixture.number });
  }
  return [...once.values()].sort(byKickOff);
}

function roundFinder({ rounds }: SeasonPlan) {
  const roundOf = rounds.flatMap((round) =>
    Array.from<SeasonRound>({ length: round.matchCount }).fill(round)
  );
  return (number: number | undefined, among: readonly SeasonRound[]): SeasonRound | undefined =>
    among.find((round) => number !== undefined && round === roundOf[number - 1]);
}

function entriesOf(fixtures: readonly Fixture[], season: SeasonSoFar): Entry[] {
  const tables = roundsOf('table', season);
  const groupOf = new Map(season.teams.map(({ id, groupId }) => [id, groupId]));
  const inTables = season.matches.filter(({ roundId }) => tables.some(({ id }) => id === roundId));
  const met = new Set(inTables.map(meetingOf));
  const size = tables.reduce((sum, { matchCount }) => sum + matchCount, 0);
  let count = inTables.length;
  let end = Math.max(...inTables.map(({ kickOff }) => kickOff));
  for (const fixture of fixtures) {
    const meeting = meetingOf(sidesOf(fixture));
    const [group, otherGroup] = teamsIn(sidesOf(fixture)).map((id) => groupOf.get(id));
    const isKnockout = fixture.heading?.stage === 'knockout' || group !== otherGroup;
    if (meeting !== undefined && !met.has(meeting) && !isKnockout) {
      met.add(meeting);
      count += 1;
      end = Math.max(end, fixture.kickOff);
    }
  }
  const entries = fixtures.map((fixture) => {
    const { heading, kickOff } = fixture;
    const sides = sidesOf(fixture);
    const isLate = kickOff > end && (count >= size || !met.has(meetingOf(sides)));
    const stage = heading?.stage ?? (isLate ? 'knockout' : 'table');
    const rounds = roundsOf(stage, season).filter(
      ({ kind, position }) =>
        (heading?.kind ?? kind) === kind && (heading?.position ?? position) === position
    );
    return { fixture, sides, rounds, isKnockout: stage === 'knockout' };
  });

  const roundOf = roundFinder(season);
  const named = new Set(fixtures.flatMap(({ home, away }) => [home.origin, away.origin]));
  const isOwn = ({ fixture: { startsWith }, rounds }: (typeof entries)[number]) =>
    roundOf(startsWith, rounds) !== undefined || named.has(`W${startsWith}`);
  const strange = entries.filter(
    (entry) => entry.isKnockout && entry.fixture.startsWith !== undefined && !isOwn(entry)
  );
  return entries.map((entry) => {
    const { fixture, sides, rounds, isKnockout } = entry;
    if (!isKnockout) {
      const open = { ...sides, homeOrigin: null, awayOrigin: null };
      return { fixture, sides: open, number: null, rounds };
    }
    const isListed = strange.length <= matchesNobodyNames && isOwn(entry);
    const number = fixture.number ?? (isListed ? fixture.startsWith : undefined);
    const round = roundOf(number, rounds);
    return { fixture, sides, number: number ?? null, rounds: round ? [round] : rounds };
  });
}

function sidesAfter(match: Sides, read: Sides): Sides | undefined {
  const isTurned = likenessOf(turned(match), read) > likenessOf(match, read);
  const own = isTurned ? turned(match) : match;
  const both = {
    homeTeamId: read.homeTeamId ?? own.homeTeamId,
    awayTeamId: read.awayTeamId ?? own.awayTeamId,
    homeOrigin: read.homeOrigin ?? own.homeOrigin,
    awayOrigin: read.awayOrigin ?? own.awayOrigin,
  };
  const had = teamsIn(match);
  const has = teamsIn(both);
  if (!had.every((id) => has.includes(id))) {
    return undefined;
  }
  return isTurned && had.length === has.length ? turned(both) : both;
}

function areUnlike<Value>(one: Value | null | undefined, other: Value | null | undefined): boolean {
  return one != null && other != null && one !== other;
}

const waysToKnow: readonly ((match: KnownMatch, entry: Entry) => boolean)[] = [
  (match, { number }) => number !== null && match.number === number,
  (match, { sides }) => originsOf(sides) !== undefined && originsOf(match) === originsOf(sides),
  (match, { fixture, number }) =>
    match.kickOff === fixture.kickOff && !areUnlike(match.number, number),
];

export function calendarOf(found: readonly Fixture[], season: SeasonSoFar): Calendar {
  const entries = entriesOf(withoutTwins(found), season);
  const waiting = new Set(season.matches.toSorted(byKickOff));
  const planned = new Set<PlannedMatch>(season.matches);
  const matches: PlannedMatch[] = [];
  const refusals: Refusal[] = [];
  let unchanged = 0;

  function claim(
    { rounds, sides }: Entry,
    isIt: (match: KnownMatch) => boolean
  ): KnownMatch | undefined {
    const match = [...waiting].find(
      (one) =>
        rounds.some(({ id }) => id === one.roundId) &&
        sidesAfter(one, sides) !== undefined &&
        isIt(one)
    );
    if (match !== undefined) {
      waiting.delete(match);
    }
    return match;
  }

  function plan(match: PlannedMatch): BrokenRule | undefined {
    const rule = ruleBrokenBy(match, [...planned], season);
    if (rule === undefined) {
      planned.add(match);
      matches.push(match);
    }
    return rule;
  }

  function change(known: KnownMatch, { fixture, sides, number }: Entry): BrokenRule | undefined {
    const after = {
      ...known,
      ...sidesAfter(known, sides),
      number: number ?? known.number,
      kickOff: known.hasResult ? known.kickOff : fixture.kickOff,
    };
    if (changeable.every((field) => after[field] === known[field])) {
      unchanged += 1;
      return undefined;
    }
    planned.delete(known);
    const rule = plan(after);
    if (rule !== undefined) {
      planned.add(known);
    }
    return rule;
  }

  function add(entry: Entry): Refusal['rule'] | undefined {
    let rule: Refusal['rule'] = 'round_unknown';
    for (const { id: roundId } of entry.rounds) {
      const { fixture, sides, number } = entry;
      const broken = plan({ id: null, roundId, ...sides, number, kickOff: fixture.kickOff });
      if (broken === undefined) {
        return undefined;
      }
      rule = broken;
    }
    const isOpen = (match: KnownMatch) =>
      !areUnlike(match.number, entry.number) &&
      !areUnlike(originsOf(match), originsOf(entry.sides));
    const open = rule === 'round_full' ? claim(entry, isOpen) : undefined;
    return open === undefined ? rule : change(open, entry);
  }

  const known = new Map<Entry, KnownMatch | undefined>();
  for (const entry of entries) {
    const meeting = meetingOf(entry.sides);
    const isTable = entry.rounds.some(({ stage }) => stage === 'table');
    const rounds = isTable ? roundsOf('table', season) : entry.rounds;
    known.set(
      entry,
      claim({ ...entry, rounds }, (match) => meeting !== undefined && meetingOf(match) === meeting)
    );
  }
  for (const isKnown of waysToKnow) {
    for (const entry of entries) {
      known.set(entry, known.get(entry) ?? claim(entry, (match) => isKnown(match, entry)));
    }
  }
  for (const [entry, match] of known) {
    const rule = match === undefined ? add(entry) : change(match, entry);
    if (rule !== undefined) {
      refusals.push({ fixture: entry.fixture, rule });
    }
  }
  const order = season.rounds.map(({ id }) => id);
  matches.sort(
    (one, other) =>
      order.indexOf(one.roundId) - order.indexOf(other.roundId) || byKickOff(one, other)
  );
  return { matches, unchanged, refusals };
}
