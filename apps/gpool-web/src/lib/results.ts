import type { Result, Stage } from './seasons.ts';

export type Score = Result['afterNinetyMinutes'];

type Played = Omit<Result, 'bestPlayerId'>;

export const endings = ['ninety_minutes', 'extra_time', 'shoot_out'] as const;

export type Ending = (typeof endings)[number];

export interface Goals {
  readonly home: number | null;
  readonly away: number | null;
}

export interface ResultDraft {
  readonly ending: Ending;
  readonly afterNinetyMinutes: Goals;
  readonly afterExtraTime: Goals | null;
  readonly shootOut: Goals;
}

export type ResultFlaw =
  | 'goals_missing'
  | 'winner_missing'
  | 'no_extra_time'
  | 'fewer_goals'
  | 'no_shoot_out'
  | 'shoot_out_level';

const noGoals: Goals = { home: null, away: null };

export function endingOf({ afterExtraTime, shootOut }: Played): Ending {
  if (shootOut !== null) {
    return 'shoot_out';
  }
  return afterExtraTime === null ? 'ninety_minutes' : 'extra_time';
}

export function draftOf(result: Played | null): ResultDraft {
  return {
    ending: result === null ? 'ninety_minutes' : endingOf(result),
    afterNinetyMinutes: result?.afterNinetyMinutes ?? noGoals,
    afterExtraTime: result?.afterExtraTime ?? null,
    shootOut: result?.shootOut ?? noGoals,
  };
}

export function finalScoreOf({ afterNinetyMinutes, afterExtraTime }: Played): Score {
  return afterExtraTime ?? afterNinetyMinutes;
}

function scoreOf({ home, away }: Goals): Score | null {
  return home === null || away === null ? null : { home, away };
}

function isLevel({ home, away }: Score): boolean {
  return home === away;
}

export function playedOf(draft: ResultDraft, stage: Stage['kind']): Played | ResultFlaw {
  const afterNinetyMinutes = scoreOf(draft.afterNinetyMinutes);
  if (afterNinetyMinutes === null) {
    return 'goals_missing';
  }
  if (stage === 'table' || draft.ending === 'ninety_minutes') {
    return stage === 'knockout' && isLevel(afterNinetyMinutes)
      ? 'winner_missing'
      : { afterNinetyMinutes, afterExtraTime: null, shootOut: null };
  }
  if (!isLevel(afterNinetyMinutes)) {
    return 'no_extra_time';
  }
  const afterExtraTime = draft.afterExtraTime === null ? null : scoreOf(draft.afterExtraTime);
  const last = afterExtraTime ?? afterNinetyMinutes;
  if (draft.afterExtraTime !== null && afterExtraTime === null) {
    return 'goals_missing';
  }
  if (last.home < afterNinetyMinutes.home || last.away < afterNinetyMinutes.away) {
    return 'fewer_goals';
  }
  if (draft.ending === 'extra_time') {
    return isLevel(last)
      ? 'winner_missing'
      : { afterNinetyMinutes, afterExtraTime, shootOut: null };
  }
  const shootOut = scoreOf(draft.shootOut);
  if (!isLevel(last)) {
    return 'no_shoot_out';
  }
  if (shootOut === null) {
    return 'goals_missing';
  }
  return isLevel(shootOut) ? 'shoot_out_level' : { afterNinetyMinutes, afterExtraTime, shootOut };
}
