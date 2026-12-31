import type { Entry, SavingState } from './autosave.ts';
import type { PickedMatch, SavedPick } from './pools.ts';
import type { Goals, Score } from './results.ts';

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

export interface Answered<Picked> {
  readonly asOf: string;
  readonly pick: Picked | null;
}

export type AnsweredPick = Answered<NonNullable<PickedMatch['pick']>>;

type Kept = Pick<NonNullable<PickedMatch['pick']>, 'updatedAt'>;
type Saved = Pick<SavedPick, 'updatedAt'>;

export function pickKey({ matchId, homeTeamId, awayTeamId }: PickTarget): string {
  return [matchId, homeTeamId, awayTeamId].join(' ');
}

function knowsOf({ asOf, pick }: Answered<Kept>, saved: Saved): boolean {
  if (pick?.updatedAt && pick.updatedAt >= saved.updatedAt) {
    return true;
  }
  return Date.parse(asOf) - Date.parse(saved.updatedAt) > settledAfterMs;
}

export function newerEntry<Value, Answer extends Saved>(
  answered: Answered<Kept>,
  entry: Entry<Value, Answer> | undefined
): Entry<Value, Answer> | undefined {
  const isKnown =
    entry?.state === 'saved' && entry.answer !== undefined && knowsOf(answered, entry.answer);
  return isKnown ? undefined : entry;
}

export function shownPick(answered: AnsweredPick, entry: PickEntry | undefined): ShownPick {
  const { pick } = answered;
  const newer = newerEntry(answered, entry);
  if (newer !== undefined) {
    const made = pick !== null || newer.answer !== undefined;
    return { goals: newer.value, state: newer.state, made };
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
