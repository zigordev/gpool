import { describe, expect, it } from 'vitest';
import { ranked, type Tally } from './ranking.ts';

function tally(
  name: string,
  points: number,
  exactScore = 0,
  goalDifference = 0,
  outcome = 0
): Tally {
  return {
    id: name,
    name,
    you: false,
    points,
    matchScores: { exactScore, goalDifference, outcome },
  };
}

function orderOf(...tallies: Tally[]): string[] {
  return ranked(tallies).map(({ position, name }) => `${position} ${name}`);
}

describe('the order of the standings', () => {
  it('puts more points first', () => {
    expect(orderOf(tally('Ada', 5), tally('Grace', 15), tally('Mary', 10))).toEqual([
      '1 Grace',
      '2 Mary',
      '3 Ada',
    ]);
  });

  it('puts more exact scores first when the points are the same', () => {
    expect(orderOf(tally('Ada', 10, 0, 0, 2), tally('Grace', 10, 1))).toEqual(['1 Grace', '2 Ada']);
  });

  it('puts more picks that earned points first when the exact scores are the same too', () => {
    expect(orderOf(tally('Ada', 6, 0, 2), tally('Grace', 6, 0, 0, 3))).toEqual([
      '1 Grace',
      '2 Ada',
    ]);
  });

  it('shares a position when nothing separates two members, and then leaves one out', () => {
    expect(
      orderOf(
        tally('Ada', 6, 1, 0, 1),
        tally('Grace', 9, 2, 0, 1),
        tally('Mary', 6, 1, 1),
        tally('Edith', 1, 0, 0, 1)
      )
    ).toEqual(['1 Grace', '2 Ada', '2 Mary', '4 Edith']);
  });

  it('gives everyone the first position before there are points', () => {
    expect(orderOf(tally('Ada', 0), tally('Grace', 0))).toEqual(['1 Ada', '1 Grace']);
  });

  it('puts fewer than no points last', () => {
    expect(orderOf(tally('Ada', -3), tally('Grace', 0))).toEqual(['1 Grace', '2 Ada']);
  });
});
