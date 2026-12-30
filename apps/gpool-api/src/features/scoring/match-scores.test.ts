import { describe, expect, it } from 'vitest';
import { scoreOf } from '../../../test/picks.ts';
import { readyMade } from '../rules/ready-made.ts';
import { earnedBy } from './match-scores.ts';

function earned(pick: string, ended: string, set: keyof typeof readyMade) {
  const best = earnedBy(scoreOf(pick), scoreOf(ended), readyMade[set].matchScores);
  return best === undefined ? 'nothing' : `${best.points} for ${best.rule}`;
}

describe('what the pick of a score earns', () => {
  it.each([
    ['2-1', '2-1', '4 for exact_score'],
    ['2-1', '3-2', '3 for goal_difference'],
    ['2-1', '3-0', '2 for outcome'],
    ['2-1', '1-1', 'nothing'],
    ['2-1', '1-2', 'nothing'],
    ['0-2', '1-3', '3 for goal_difference'],
    ['0-2', '0-1', '2 for outcome'],
    ['0-0', '0-0', '4 for exact_score'],
    ['1-1', '2-2', '2 for outcome'],
    ['1-1', '0-1', 'nothing'],
  ])('with 4-3-2, a pick of %s that ends %s earns %s', (pick, ended, expected) => {
    expect(earned(pick, ended, 'four_three_two')).toBe(expected);
  });

  it('goes to the right winner where the difference gives nothing', () => {
    expect(earned('2-1', '3-2', 'classic')).toBe('5 for outcome');
    expect(earned('2-1', '3-2', 'simple')).toBe('1 for outcome');
  });

  it('goes to an easier line where the exact score gives nothing', () => {
    const winners = { exactScore: 0, goalDifference: 0, outcome: 3 };

    expect(earnedBy(scoreOf('2-1'), scoreOf('2-1'), winners)).toEqual({
      rule: 'outcome',
      points: 3,
    });
  });

  it('is the best line, also in a pool that gives more for a lower one', () => {
    const odd = { exactScore: 1, goalDifference: 5, outcome: 5 };

    expect(earnedBy(scoreOf('2-1'), scoreOf('2-1'), odd)).toEqual({
      rule: 'goal_difference',
      points: 5,
    });
  });

  it('is nothing in a pool that gives nothing', () => {
    const none = { exactScore: 0, goalDifference: 0, outcome: 0 };

    expect(earnedBy(scoreOf('2-1'), scoreOf('2-1'), none)).toBeUndefined();
  });
});
