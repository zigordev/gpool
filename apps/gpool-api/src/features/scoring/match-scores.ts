import type { matchScoreRules } from '../../db/schema.ts';
import type { Rules } from '../rules/schemas.ts';

export interface Score {
  readonly home: number;
  readonly away: number;
}

export type MatchScoreRule = (typeof matchScoreRules)[number];

export interface Earned {
  readonly rule: MatchScoreRule;
  readonly points: number;
}

function reachedBy(pick: Score, score: Score): readonly MatchScoreRule[] {
  const picked = pick.home - pick.away;
  const ended = score.home - score.away;
  if (Math.sign(picked) !== Math.sign(ended)) {
    return [];
  }
  const reached: MatchScoreRule[] = [];
  if (pick.home === score.home && pick.away === score.away) {
    reached.push('exact_score');
  }
  if (picked === ended && ended !== 0) {
    reached.push('goal_difference');
  }
  return [...reached, 'outcome'];
}

export function earnedBy(
  pick: Score,
  score: Score,
  { exactScore, goalDifference, outcome }: Rules['matchScores']
): Earned | undefined {
  const pointsOf = { exact_score: exactScore, goal_difference: goalDifference, outcome };
  let best: Earned | undefined;
  for (const rule of reachedBy(pick, score)) {
    const points = pointsOf[rule];
    if (points > (best?.points ?? 0)) {
      best = { rule, points };
    }
  }
  return best;
}
