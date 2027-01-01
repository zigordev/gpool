import type { MemberPick, PickedMatch, PoolRoundDetail } from './pools.ts';
import type { Score } from './results.ts';

export type MatchState = 'waiting' | 'open' | 'locked' | 'finished';

export function stateOf(
  { open, locksAt, result }: Pick<PickedMatch, 'open' | 'locksAt' | 'result'>,
  asOf: string
): MatchState {
  if (result !== null) {
    return 'finished';
  }
  if (open) {
    return 'open';
  }
  return locksAt <= asOf ? 'locked' : 'waiting';
}

export function hasStarted({ kickOff }: Pick<PickedMatch, 'kickOff'>, asOf: string): boolean {
  return kickOff <= asOf;
}

export interface Locking {
  readonly open: boolean;
  readonly locksAt: string | null;
}

export function nextLockIn(picks: readonly Locking[]): string | undefined {
  return picks
    .flatMap(({ open, locksAt }) => (open && locksAt !== null ? [locksAt] : []))
    .sort()[0];
}

export function nextTurnIn(
  matches: readonly Pick<PickedMatch, 'locksAt' | 'kickOff'>[],
  asOf: string
): string | undefined {
  return matches
    .flatMap(({ locksAt, kickOff }) => [locksAt, kickOff])
    .filter((moment) => moment > asOf)
    .sort()[0];
}

export interface RoundGains {
  readonly counted: boolean;
  readonly points: number;
}

export function gainsIn({
  matches,
  bracket,
}: Pick<PoolRoundDetail, 'matches' | 'bracket'>): RoundGains {
  const gains = [...matches.map(({ earned }) => earned), ...bracket];
  return {
    counted: bracket.length > 0 || matches.some(({ result }) => result !== null),
    points: gains.reduce((sum, gain) => sum + (gain?.points ?? 0), 0),
  };
}

export interface LockPlan {
  readonly how: 'at_kick_off' | 'together' | 'by_then';
  readonly last: string;
  readonly count: number;
}

export interface LockingRound {
  readonly asOf: string;
  readonly matches: readonly Pick<PickedMatch, 'open' | 'locksAt' | 'kickOff'>[];
}

export function lockPlanOf({ asOf, matches }: LockingRound): LockPlan | undefined {
  const ahead = matches.filter(({ locksAt }) => locksAt > asOf);
  const moments = ahead.map(({ locksAt }) => locksAt).sort();
  const last = moments.at(-1);
  if (last === undefined || !ahead.some(({ open }) => open)) {
    return undefined;
  }
  const early = ahead.some(({ locksAt, kickOff }) => locksAt !== kickOff);
  const together = moments[0] === last ? 'together' : 'by_then';
  return { how: early ? together : 'at_kick_off', last, count: ahead.length };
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
