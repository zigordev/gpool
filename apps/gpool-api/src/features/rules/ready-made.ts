import type { RuleSetId, Rules } from './schemas.ts';

export const readyMade: Readonly<Record<RuleSetId, Rules>> = {
  classic: { matchScores: { exactScore: 10, goalDifference: 0, outcome: 5 } },
  simple: { matchScores: { exactScore: 3, goalDifference: 0, outcome: 1 } },
  four_three_two: { matchScores: { exactScore: 4, goalDifference: 3, outcome: 2 } },
};
