import { describe, expect, it } from 'vitest';
import { flawsOf } from './flaws.ts';
import { readyMade } from './ready-made.ts';

type Points = readonly [exactScore: number, goalDifference: number, outcome: number];

function flawsIn([exactScore, goalDifference, outcome]: Points): string[] {
  return flawsOf({ matchScores: { exactScore, goalDifference, outcome } }).map(
    ({ pointer, code }) => `${pointer} ${code}`
  );
}

const exactScore = '/matchScores/exactScore less_than_easier';
const goalDifference = '/matchScores/goalDifference less_than_easier';

describe('the rules that a pool can play by', () => {
  it.each<Points>([
    [5, 3, 2],
    [5, 5, 5],
    [0, 0, 1],
    [1, 0, 0],
    [0, 3, 0],
    [0, 3, 1],
    [3, 0, 3],
  ])('give %d, %d and %d points', (...points) => {
    expect(flawsIn(points)).toEqual([]);
  });

  it('are those of every ready-made set', () => {
    expect(Object.values(readyMade).flatMap(flawsOf)).toEqual([]);
  });
});

describe('the rules that no pool can play by', () => {
  it.each<readonly [Points, readonly string[]]>([
    [[0, 0, 0], ['/matchScores nothing_given']],
    [[3, 0, 5], [exactScore]],
    [[3, 5, 1], [exactScore]],
    [[5, 1, 2], [goalDifference]],
    [[0, 1, 2], [goalDifference]],
    [
      [2, 1, 3],
      [exactScore, goalDifference],
    ],
  ])('%j', (points, flaws) => {
    expect(flawsIn(points)).toEqual(flaws);
  });
});
