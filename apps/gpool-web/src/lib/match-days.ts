import { wallClockOf } from './kick-offs.ts';
import type { PickedMatch } from './pools.ts';

const dayMs = 86_400_000;
const nearDays = ['yesterday', 'today', 'tomorrow'] as const;

export type NearDay = (typeof nearDays)[number];

export interface Clock {
  readonly asOf: string;
  readonly timeZone: string;
}

export interface Day {
  readonly near: NearDay | null;
  readonly thisYear: boolean;
}

export type MatchesOfDay<Match> = readonly [Match, ...Match[]];

function dateOf(moment: string, timeZone: string): string {
  return wallClockOf(moment, timeZone).slice(0, 10);
}

export function dayOf(moment: string, { asOf, timeZone }: Clock): Day {
  const date = dateOf(moment, timeZone);
  const today = dateOf(asOf, timeZone);
  const daysAhead = (Date.parse(date) - Date.parse(today)) / dayMs;
  return {
    near: nearDays[daysAhead + 1] ?? null,
    thisYear: date.slice(0, 4) === today.slice(0, 4),
  };
}

export function matchDays<Match extends Pick<PickedMatch, 'kickOff'>>(
  matches: readonly Match[],
  timeZone: string
): MatchesOfDay<Match>[] {
  const days = Map.groupBy(matches, ({ kickOff }) => dateOf(kickOff, timeZone));
  return [...days.values()].map((ofDay) => ofDay as [Match, ...Match[]]);
}
