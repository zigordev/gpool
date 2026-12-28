import type { Fixture } from './fixtures.ts';
import {
  type BrokenRule,
  meetingOf,
  type Pair,
  type PlannedMatch,
  roundsOf,
  ruleBrokenBy,
  type SeasonPlan,
  type SeasonRound,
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
  readonly pair: Pair;
  readonly rounds: readonly SeasonRound[];
}

type Timed = Pick<PlannedMatch, 'kickOff'>;

function pairOf({ home, away }: Fixture): Pair {
  return { homeTeamId: home.team?.id ?? null, awayTeamId: away.team?.id ?? null };
}

function byKickOff(one: Timed, other: Timed): number {
  return one.kickOff - other.kickOff;
}

function withoutTwins(fixtures: readonly Fixture[]): Fixture[] {
  const once = new Map<string, Fixture>();
  for (const fixture of fixtures) {
    const key = `${fixture.kickOff} ${meetingOf(pairOf(fixture)) ?? fixture.quote}`;
    once.set(key, once.get(key) ?? fixture);
  }
  return [...once.values()].sort(byKickOff);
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
    const meeting = meetingOf(pairOf(fixture));
    const [group, otherGroup] = teamsIn(pairOf(fixture)).map((id) => groupOf.get(id));
    const isKnockout = fixture.heading?.stage === 'knockout' || group !== otherGroup;
    if (meeting !== undefined && !met.has(meeting) && !isKnockout) {
      met.add(meeting);
      count += 1;
      end = Math.max(end, fixture.kickOff);
    }
  }
  return fixtures.map((fixture) => {
    const { heading, kickOff } = fixture;
    const pair = pairOf(fixture);
    const isLate = kickOff > end && (count >= size || !met.has(meetingOf(pair)));
    const inStage = roundsOf(heading?.stage ?? (isLate ? 'knockout' : 'table'), season);
    const rounds = inStage.filter(
      ({ kind, position }) =>
        (heading?.kind ?? kind) === kind && (heading?.position ?? position) === position
    );
    return { fixture, pair, rounds };
  });
}

function teamsAfter(match: Pair, read: Pair): Pair | undefined {
  const had = teamsIn(match);
  if (teamsIn(read).every((id) => had.includes(id))) {
    return match;
  }
  const both = {
    homeTeamId: read.homeTeamId ?? match.homeTeamId,
    awayTeamId: read.awayTeamId ?? match.awayTeamId,
  };
  return had.every((id) => teamsIn(both).includes(id)) ? both : undefined;
}

export function calendarOf(found: readonly Fixture[], season: SeasonSoFar): Calendar {
  const entries = entriesOf(withoutTwins(found), season);
  const waiting = new Set(season.matches.toSorted(byKickOff));
  const planned = new Set<PlannedMatch>(season.matches);
  const matches: PlannedMatch[] = [];
  const refusals: Refusal[] = [];
  let unchanged = 0;

  function claim({ rounds }: Entry, isIt: (match: KnownMatch) => boolean): KnownMatch | undefined {
    const match = [...waiting].find(
      (one) => rounds.some(({ id }) => id === one.roundId) && isIt(one)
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

  function change(known: KnownMatch, { pair, fixture }: Entry): BrokenRule | undefined {
    const { homeTeamId, awayTeamId } = teamsAfter(known, pair) ?? known;
    const { kickOff } = fixture;
    const isSame =
      homeTeamId === known.homeTeamId &&
      awayTeamId === known.awayTeamId &&
      kickOff === known.kickOff;
    if (known.hasResult || isSame) {
      unchanged += 1;
      return undefined;
    }
    planned.delete(known);
    const rule = plan({ ...known, homeTeamId, awayTeamId, kickOff });
    if (rule !== undefined) {
      planned.add(known);
    }
    return rule;
  }

  function add(entry: Entry): Refusal['rule'] | undefined {
    let rule: Refusal['rule'] = 'round_unknown';
    for (const { id: roundId } of entry.rounds) {
      const { pair, fixture } = entry;
      const broken = plan({ id: null, roundId, ...pair, kickOff: fixture.kickOff });
      if (broken === undefined) {
        return undefined;
      }
      rule = broken;
    }
    const open =
      rule === 'round_full'
        ? claim(entry, (match) => teamsAfter(match, entry.pair) !== undefined)
        : undefined;
    return open === undefined ? rule : change(open, entry);
  }

  const known = new Map<Entry, KnownMatch | undefined>();
  for (const entry of entries) {
    const meeting = meetingOf(entry.pair);
    const isTable = entry.rounds.some(({ stage }) => stage === 'table');
    const rounds = isTable ? roundsOf('table', season) : entry.rounds;
    known.set(
      entry,
      claim({ ...entry, rounds }, (match) => meeting !== undefined && meetingOf(match) === meeting)
    );
  }
  for (const entry of entries) {
    const match =
      known.get(entry) ??
      claim(
        entry,
        (one) => one.kickOff === entry.fixture.kickOff && teamsAfter(one, entry.pair) !== undefined
      );
    known.set(entry, match);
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
