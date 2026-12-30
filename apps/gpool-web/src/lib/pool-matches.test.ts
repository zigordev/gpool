import { describe, expect, it } from 'vitest';
import { alsoTonight, officeRound, played, started, tonight, waiting } from '../../test/picks.ts';
import { nextLockIn, spreadOf, stateOf } from './pool-matches.ts';

describe('the state of a match', () => {
  it('is what a person can do with it, and what it is waiting for', () => {
    expect(stateOf(tonight)).toBe('open');
    expect(stateOf(started)).toBe('locked');
    expect(stateOf(played)).toBe('finished');
    expect(stateOf(waiting)).toBe('waiting');
    expect(stateOf({ ...waiting, homeTeam: null })).toBe('waiting');
    expect(stateOf({ ...waiting, homeTeam: null, awayTeam: waiting.homeTeam })).toBe('waiting');
  });
});

describe('the next lock', () => {
  it('is the first one of the matches that are open', () => {
    const later = { ...alsoTonight, locksAt: '2028-06-14T19:05:00.000Z' };

    expect(nextLockIn([started, later, tonight])).toBe(tonight.locksAt);
    expect(nextLockIn(officeRound.matches)).toBe(tonight.locksAt);
    expect(nextLockIn([started, played, waiting])).toBeUndefined();
    expect(nextLockIn([])).toBeUndefined();
  });
});

describe('the spread of the picks', () => {
  const picks = (...scores: (readonly [number, number] | null)[]) =>
    scores.map((score) => ({ pick: score && { home: score[0], away: score[1] } }));

  it('shares out the picks that were made, and leaves out who made none', () => {
    expect(spreadOf(picks([2, 1], [1, 0], [0, 0], [0, 3], null, null))).toEqual({
      home: 0.5,
      draw: 0.25,
      away: 0.25,
      popular: [],
    });
  });

  it('names at most three scores that more than one person picked, the most popular first', () => {
    const scores = picks(
      [1, 1],
      [2, 1],
      [0, 0],
      [2, 1],
      [1, 2],
      [0, 0],
      [2, 1],
      [3, 3],
      [1, 2],
      [1, 1],
      [0, 0],
      [2, 1]
    );

    expect(spreadOf(scores)?.popular).toEqual([
      { home: 2, away: 1, count: 4 },
      { home: 0, away: 0, count: 3 },
      { home: 1, away: 1, count: 2 },
    ]);
  });

  it('is nothing while nobody has picked', () => {
    expect(spreadOf(picks(null, null))).toBeNull();
    expect(spreadOf([])).toBeNull();
  });
});
