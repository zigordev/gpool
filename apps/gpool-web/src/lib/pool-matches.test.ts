import { describe, expect, it } from 'vitest';
import {
  alsoTonight,
  lockingAt,
  officeFinal,
  officeFirstRound,
  officeRound,
  officeSemiFinals,
  played,
  started,
  tonight,
  waiting,
} from '../../test/picks.ts';
import {
  gainsIn,
  hasStarted,
  lockPlanOf,
  nextLockIn,
  nextTurnIn,
  spreadOf,
  stateOf,
} from './pool-matches.ts';

const { asOf } = officeRound;
const anHourAgo = '2028-06-14T15:00:00.000Z';

describe('the state of a match', () => {
  it('is what a person can do with it, and what it is waiting for', () => {
    expect(stateOf(tonight, asOf)).toBe('open');
    expect(stateOf(started, asOf)).toBe('locked');
    expect(stateOf(played, asOf)).toBe('finished');
    expect(stateOf(waiting, asOf)).toBe('waiting');
  });

  it('is locked from the moment its picks lock, also before it starts or has its teams', () => {
    expect(stateOf({ ...tonight, open: false, locksAt: anHourAgo }, asOf)).toBe('locked');
    expect(stateOf({ ...waiting, locksAt: anHourAgo }, asOf)).toBe('locked');
    expect(stateOf({ ...waiting, locksAt: asOf }, asOf)).toBe('locked');
  });
});

describe('the start of a match', () => {
  it('is its kick-off, whenever its picks have locked', () => {
    expect(hasStarted(started, asOf)).toBe(true);
    expect(hasStarted({ kickOff: asOf }, asOf)).toBe(true);
    expect(hasStarted(tonight, asOf)).toBe(false);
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

  it('is the one of the bracket when that locks before them', () => {
    const bracket = { open: true, locksAt: '2028-06-14T18:00:00.000Z' };

    expect(nextLockIn([tonight, bracket])).toBe(bracket.locksAt);
    expect(nextLockIn([tonight, { ...bracket, open: false }])).toBe(tonight.locksAt);
    expect(nextLockIn([{ open: true, locksAt: null }])).toBeUndefined();
  });
});

describe('the next turn', () => {
  it('is the first lock or kick-off that is still to come', () => {
    const lockedEarly = { kickOff: tonight.kickOff, locksAt: anHourAgo };
    const locksSoon = { kickOff: waiting.kickOff, locksAt: '2028-06-14T18:00:00.000Z' };

    expect(nextTurnIn([started, waiting, lockedEarly], asOf)).toBe(tonight.kickOff);
    expect(nextTurnIn([lockedEarly, locksSoon], asOf)).toBe(locksSoon.locksAt);
    expect(nextTurnIn([started, played], asOf)).toBeUndefined();
    expect(nextTurnIn([{ kickOff: asOf, locksAt: asOf }], asOf)).toBeUndefined();
  });
});

describe('what a round has brought', () => {
  it('is the points of its matches and of the bracket together', () => {
    expect(gainsIn(officeFirstRound)).toEqual({ counted: true, points: 15 });
    expect(gainsIn(officeSemiFinals)).toEqual({ counted: true, points: 22 });
    expect(gainsIn(officeFinal)).toEqual({ counted: true, points: 40 });
  });

  it('counts from the first result on, also when it brought nothing', () => {
    expect(gainsIn(officeRound)).toEqual({ counted: false, points: 0 });
    const missed = [...officeRound.matches, { ...played, pick: null, earned: null }];
    expect(gainsIn({ matches: missed, bracket: [] })).toEqual({ counted: true, points: 0 });
  });

  it('counts the bracket before any match of the round has a result', () => {
    const { bracket } = officeSemiFinals;

    expect(gainsIn({ matches: officeRound.matches, bracket })).toEqual({
      counted: true,
      points: 12,
    });
  });
});

describe('how the matches of a round lock', () => {
  const planAt = (moment: string) => lockPlanOf(lockingAt(officeRound, moment));

  it('is each one at its kick-off, while nothing locks earlier', () => {
    expect(lockPlanOf(officeRound)).toEqual({
      how: 'at_kick_off',
      last: waiting.kickOff,
      count: 5,
    });
  });

  it('is all together when one moment comes before every kick-off', () => {
    const last = '2028-06-14T18:00:00.000Z';

    expect(planAt(last)).toEqual({ how: 'together', last, count: 5 });
  });

  it('counts the matches that wait for a team, and none that has locked, also while one takes a pick', () => {
    const last = tonight.kickOff;
    const matches = [{ ...waiting, locksAt: asOf }, tonight, { ...waiting, locksAt: last }];

    expect(lockPlanOf({ asOf, matches })).toEqual({ how: 'together', last, count: 2 });
  });

  it('is by then when some start before that moment', () => {
    const last = '2028-06-15T12:00:00.000Z';

    expect(planAt(last)).toEqual({ how: 'by_then', last, count: 5 });
  });

  it('is nothing while no match takes a pick', () => {
    expect(planAt(anHourAgo)).toBeUndefined();
    expect(lockPlanOf({ asOf, matches: [started, waiting] })).toBeUndefined();
    expect(lockPlanOf({ asOf, matches: [] })).toBeUndefined();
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
