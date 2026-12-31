import { describe, expect, it } from 'vitest';
import { movedBy, ranked, type Tally } from './ranking.ts';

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

function movesOf(round: readonly Tally[], all: readonly Tally[]): string[] {
  return movedBy(ranked(round), ranked(all)).map(
    ({ position, name, movement }) => `${position} ${name} ${movement}`
  );
}

describe('how far the latest round moved each member', () => {
  it('counts the positions up and down since the round before', () => {
    expect(
      movesOf(
        [tally('Ada', 9, 1, 0, 1), tally('Grace', 0), tally('Mary', 1, 0, 0, 1), tally('Edith', 0)],
        [
          tally('Ada', 14, 1, 0, 2),
          tally('Grace', 10, 1),
          tally('Mary', 9, 0, 2, 1),
          tally('Edith', 1),
        ]
      )
    ).toEqual(['1 Ada 2', '2 Grace -1', '3 Mary -1', '4 Edith 0']);
  });

  it('puts the members in the order of the round before by the same rules, exact scores included', () => {
    expect(
      movesOf(
        [tally('Ada', 10, 1), tally('Grace', 10, 0, 0, 2)],
        [tally('Ada', 20, 1, 0, 2), tally('Grace', 20, 1, 0, 2)]
      )
    ).toEqual(['1 Ada 1', '1 Grace 0']);
  });

  it('counts from the position that two members shared', () => {
    expect(
      movesOf(
        [tally('Ada', 0), tally('Grace', 5, 0, 0, 1), tally('Mary', 0)],
        [tally('Ada', 10, 1), tally('Grace', 15, 1, 0, 1), tally('Mary', 5, 0, 0, 1)]
      )
    ).toEqual(['1 Grace 0', '2 Ada -1', '3 Mary 0']);
  });

  it('says nothing while nobody has points from a round before', () => {
    const round = [tally('Ada', 10, 1), tally('Grace', 5, 0, 0, 1), tally('Mary', 0)];

    expect(movesOf(round, round)).toEqual(['1 Ada null', '2 Grace null', '3 Mary null']);
  });

  it('counts somebody whom the round does not know yet as without points in it', () => {
    expect(
      movesOf([tally('Ada', 5, 0, 0, 1)], [tally('Ada', 15, 1, 0, 1), tally('Grace', 0)])
    ).toEqual(['1 Ada 0', '2 Grace 0']);
  });
});
