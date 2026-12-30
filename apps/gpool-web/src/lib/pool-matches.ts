import type { MemberPick, PickedMatch } from './pools.ts';
import type { Score } from './results.ts';

export type MatchState = 'waiting' | 'open' | 'locked' | 'finished';

export function stateOf({
  homeTeam,
  awayTeam,
  open,
  result,
}: Pick<PickedMatch, 'homeTeam' | 'awayTeam' | 'open' | 'result'>): MatchState {
  if (result !== null) {
    return 'finished';
  }
  if (homeTeam === null || awayTeam === null) {
    return 'waiting';
  }
  return open ? 'open' : 'locked';
}

export function nextLockIn(
  matches: readonly Pick<PickedMatch, 'open' | 'locksAt'>[]
): string | undefined {
  return matches
    .filter(({ open }) => open)
    .map(({ locksAt }) => locksAt)
    .sort()[0];
}

export interface PopularScore extends Score {
  readonly count: number;
}

export interface PickSpread {
  readonly home: number;
  readonly draw: number;
  readonly away: number;
  readonly popular: readonly PopularScore[];
}

const mostPopular = 3;

export function spreadOf(picks: readonly Pick<MemberPick, 'pick'>[]): PickSpread | null {
  const scores = picks.flatMap(({ pick }) => (pick === null ? [] : [pick]));
  if (scores.length === 0) {
    return null;
  }
  const shareOf = (counts: (score: Score) => boolean) =>
    scores.filter(counts).length / scores.length;
  const popular = [...Map.groupBy(scores, ({ home, away }) => `${home}-${away}`).values()]
    .flatMap(([score, ...more]) =>
      score === undefined || more.length === 0
        ? []
        : [{ home: score.home, away: score.away, count: more.length + 1 }]
    )
    .sort((one, other) => other.count - one.count)
    .slice(0, mostPopular);
  return {
    home: shareOf(({ home, away }) => home > away),
    draw: shareOf(({ home, away }) => home === away),
    away: shareOf(({ home, away }) => home < away),
    popular,
  };
}
