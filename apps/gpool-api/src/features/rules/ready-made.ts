import type { RuleSetId, Rules } from './schemas.ts';

export const readyMade: Readonly<Record<RuleSetId, Rules>> = {
  classic: {
    matchScores: { exactScore: 10, goalDifference: 0, outcome: 5 },
    bracket: {
      roundOf32: { exactMatch: 2, rightRound: 1 },
      roundOf16: { exactMatch: 4, rightRound: 2 },
      quarterFinals: { exactMatch: 6, rightRound: 3 },
      semiFinals: { exactMatch: 8, rightRound: 4 },
      final: 10,
      champion: 15,
      thirdPlace: 5,
    },
  },
  simple: { matchScores: { exactScore: 3, goalDifference: 0, outcome: 1 } },
  four_three_two: { matchScores: { exactScore: 4, goalDifference: 3, outcome: 2 } },
};

export function rulesFor(ruleSet: RuleSetId, hasKnockout: boolean): Rules {
  const { matchScores, ...games } = readyMade[ruleSet];
  return hasKnockout ? { matchScores, ...games } : { matchScores };
}
