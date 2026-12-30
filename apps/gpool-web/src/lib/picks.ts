import type { Entry, SavingState } from './autosave.ts';
import { wallClockOf } from './kick-offs.ts';
import { type PickedMatch, type PoolRound, poolPath, type SavedPick } from './pools.ts';
import type { Goals, Score } from './results.ts';

const dayMs = 86_400_000;
const settledAfterMs = 10_000;

export interface PickTarget {
  readonly matchId: string;
  readonly homeTeamId: string;
  readonly awayTeamId: string;
  readonly title: string;
}

export type PickEntry = Entry<Score, SavedPick>;

export interface ShownPick {
  readonly goals: Score | null;
  readonly state: SavingState | 'none';
  readonly made: boolean;
}

export interface AnsweredPick {
  readonly asOf: string;
  readonly pick: PickedMatch['pick'];
}

export function pickKey({ matchId, homeTeamId, awayTeamId }: PickTarget): string {
  return [matchId, homeTeamId, awayTeamId].join(' ');
}

function knowsOf({ asOf, pick }: AnsweredPick, saved: SavedPick): boolean {
  if (pick !== null && pick.updatedAt >= saved.updatedAt) {
    return true;
  }
  return Date.parse(asOf) - Date.parse(saved.updatedAt) > settledAfterMs;
}

export function shownPick(answered: AnsweredPick, entry: PickEntry | undefined): ShownPick {
  const { pick } = answered;
  if (
    entry !== undefined &&
    (entry.state !== 'saved' || entry.answer === undefined || !knowsOf(answered, entry.answer))
  ) {
    const made = pick !== null || entry.answer !== undefined;
    return { goals: entry.value, state: entry.state, made };
  }
  return pick === null
    ? { goals: null, state: 'none', made: false }
    : { goals: { home: pick.home, away: pick.away }, state: 'saved', made: true };
}

export function pickAfter(before: Score | null, { home, away }: Goals): Score | null {
  const emptied = before !== null && (home === null || away === null);
  if (emptied || (home === null && away === null)) {
    return null;
  }
  return { home: home ?? 0, away: away ?? 0 };
}

export interface Day<Match> {
  readonly near: 'today' | 'tomorrow' | null;
  readonly thisYear: boolean;
  readonly matches: readonly [Match, ...Match[]];
}

export function daysOf<Match extends Pick<PickedMatch, 'kickOff'>>(
  matches: readonly Match[],
  { asOf, timeZone }: { readonly asOf: string; readonly timeZone: string }
): Day<Match>[] {
  const dateOf = (moment: string) => wallClockOf(moment, timeZone).slice(0, 10);
  const today = dateOf(asOf);
  const tomorrow = new Date(Date.parse(today) + dayMs).toISOString().slice(0, 10);
  const nearOf = (date: string) => {
    if (date === today) {
      return 'today';
    }
    return date === tomorrow ? 'tomorrow' : null;
  };
  const days = Map.groupBy(matches, ({ kickOff }) => dateOf(kickOff));
  return [...days].map(([date, ofDay]) => ({
    near: nearOf(date),
    thisYear: date.slice(0, 4) === today.slice(0, 4),
    matches: ofDay as [Match, ...Match[]],
  }));
}

export function placeIn(round: string | string[] | undefined): number | undefined {
  return typeof round === 'string' && /^[1-9]\d?$/.test(round) ? Number(round) : undefined;
}

export function picksPath(place?: number): string {
  return place === undefined ? '/picks' : `/picks?round=${place}`;
}

export interface OpenRound {
  readonly round: PoolRound;
  readonly path: string;
}

export interface RoundChoice {
  readonly round: PoolRound | undefined;
  readonly before: OpenRound | undefined;
  readonly after: OpenRound | undefined;
}

export function chooseRound(
  rounds: readonly PoolRound[],
  place: number | undefined,
  shortId: string
): RoundChoice {
  const asked = place === undefined ? undefined : rounds[place - 1];
  const round = asked ?? rounds.find(({ current }) => current);
  const at = round === undefined ? rounds.length : rounds.indexOf(round);
  const open = rounds.flatMap((one, index) =>
    one.openMatches === 0
      ? []
      : [
          {
            index,
            round: one,
            path: poolPath(shortId, picksPath(one.current ? undefined : index + 1)),
          },
        ]
  );
  return {
    round,
    before: open.findLast(({ index }) => index < at),
    after: open.find(({ index }) => index > at),
  };
}
