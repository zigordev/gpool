import { describe, expect, it } from 'vitest';
import { familyRounds, officeRounds } from '../../test/picks.ts';
import {
  type AnsweredPick,
  chooseRound,
  daysOf,
  type PickEntry,
  pickAfter,
  pickKey,
  picksPath,
  placeIn,
  shownPick,
} from './picks.ts';
import type { PoolRound, ScorePick } from './pools.ts';

const readAt = '2028-06-14T16:00:00.000Z';

function secondsLater(seconds: number): string {
  return new Date(Date.parse(readAt) + seconds * 1000).toISOString();
}

function picked(home: number, away: number, updatedAt = readAt): ScorePick {
  return { home, away, updatedAt };
}

function answeredWith(pick: ScorePick | null, asOf = readAt): AnsweredPick {
  return { asOf, pick };
}

function savedAs(home: number, away: number, updatedAt = readAt): PickEntry {
  return {
    value: { home, away },
    state: 'saved',
    answer: { matchId: 'm1', home, away, updatedAt },
  };
}

describe('the key of a pick', () => {
  it('names the match and both of its teams, so a pick never moves on to other teams', () => {
    const target = { matchId: 'm1', homeTeamId: 'spain', awayTeamId: 'italy', title: 'any' };

    expect(pickKey(target)).toBe(pickKey({ ...target, title: 'another' }));
    expect(pickKey(target)).not.toBe(pickKey({ ...target, matchId: 'm2' }));
    expect(pickKey(target)).not.toBe(pickKey({ ...target, awayTeamId: 'malta' }));
    expect(pickKey(target)).not.toBe(
      pickKey({ ...target, homeTeamId: 'italy', awayTeamId: 'spain' })
    );
  });
});

describe('the pick on show', () => {
  it('is what the page came with while nothing was entered in it', () => {
    expect(shownPick(answeredWith(null), undefined)).toEqual({
      goals: null,
      state: 'none',
      made: false,
    });
    expect(shownPick(answeredWith(picked(2, 1)), undefined)).toEqual({
      goals: { home: 2, away: 1 },
      state: 'saved',
      made: true,
    });
  });

  it.each(['saving', 'unsaved'] as const)(
    'is the one on its way while it is %s, and counts as made only once one was saved',
    (state) => {
      const entry: PickEntry = { value: { home: 0, away: 3 }, state, answer: undefined };
      const shown = { goals: { home: 0, away: 3 }, state };

      expect(shownPick(answeredWith(null), entry)).toEqual({ ...shown, made: false });
      expect(shownPick(answeredWith(picked(2, 1, secondsLater(60))), entry)).toEqual({
        ...shown,
        made: true,
      });
      const { answer } = savedAs(0, 2);
      expect(shownPick(answeredWith(null), { ...entry, answer })).toEqual({ ...shown, made: true });
    }
  );

  it('stays the saved one while the page is older than it', () => {
    const saved = { goals: { home: 3, away: 0 }, state: 'saved', made: true };
    const entry = savedAs(3, 0, secondsLater(1));

    expect(shownPick(answeredWith(null), entry)).toEqual(saved);
    expect(shownPick(answeredWith(picked(2, 1)), entry)).toEqual(saved);
    expect(shownPick(answeredWith(null, secondsLater(11)), entry)).toEqual(saved);
  });

  it.each([
    ['newer', 2],
    ['of the same moment', 1],
  ])('gives way to a pick of another window that is %s', (_, seconds) => {
    const answered = answeredWith(picked(1, 1, secondsLater(seconds)), secondsLater(3));

    expect(shownPick(answered, savedAs(3, 0, secondsLater(1)))).toEqual({
      goals: { home: 1, away: 1 },
      state: 'saved',
      made: true,
    });
  });

  it('is gone once a page read well after it knows of none', () => {
    const answered = answeredWith(null, secondsLater(11.001));

    expect(shownPick(answered, savedAs(3, 0, secondsLater(1)))).toEqual({
      goals: null,
      state: 'none',
      made: false,
    });
  });
});

describe('the pick after a change', () => {
  it.each([
    ['the first number of one team gives the other none', null, [2, null], [2, 0]],
    ['the same from the other side', null, [null, 0], [0, 0]],
    ['a number of a pick changes only that one', [2, 1], [3, 1], [3, 1]],
    ['a field that is emptied changes nothing yet', [2, 1], [null, 1], null],
    ['two empty fields are no pick', null, [null, null], null],
  ])('%s', (_what, before, [home, away], after) => {
    const scoreOf = (goals: (number | null)[] | null) =>
      goals === null ? null : { home: goals[0] as number, away: goals[1] as number };

    expect(
      pickAfter(scoreOf(before), { home: home as number | null, away: away as number | null })
    ).toEqual(scoreOf(after));
  });
});

describe('the days of a round', () => {
  const daysIn = (timeZone: string, asOf: string, ...kickOffs: string[]) =>
    daysOf(
      kickOffs.map((kickOff) => ({ kickOff })),
      { asOf, timeZone }
    ).map(({ near, thisYear, matches }) => [
      near ?? (thisYear ? 'a day of this year' : 'a day of another year'),
      matches.length,
    ]);

  it('are those of the time zone of the person, with today and tomorrow by name', () => {
    const kickOffs = [
      '2028-06-14T19:00:00.000Z',
      '2028-06-14T21:59:00.000Z',
      '2028-06-14T22:00:00.000Z',
      '2028-06-17T16:00:00.000Z',
    ];

    expect(daysIn('Europe/Madrid', readAt, ...kickOffs)).toEqual([
      ['today', 2],
      ['tomorrow', 1],
      ['a day of this year', 1],
    ]);
    expect(daysIn('America/Bogota', readAt, ...kickOffs)).toEqual([
      ['today', 3],
      ['a day of this year', 1],
    ]);
    expect(daysIn('Asia/Tokyo', readAt, ...kickOffs)).toEqual([
      ['today', 3],
      ['a day of this year', 1],
    ]);
  });

  it('know tomorrow across the end of a year, and the night when the clocks change', () => {
    expect(
      daysIn(
        'UTC',
        '2028-12-31T12:00:00.000Z',
        '2029-01-01T12:00:00.000Z',
        '2029-01-02T12:00:00.000Z'
      )
    ).toEqual([
      ['tomorrow', 1],
      ['a day of another year', 1],
    ]);
    expect(daysIn('Europe/Madrid', '2028-10-28T22:30:00.000Z', '2028-10-29T22:30:00.000Z')).toEqual(
      [['today', 1]]
    );
    expect(daysIn('Europe/Madrid', '2028-10-28T22:30:00.000Z', '2028-10-29T23:30:00.000Z')).toEqual(
      [['tomorrow', 1]]
    );
  });
});

describe('the round in the address', () => {
  it('is its place among the rounds, and nothing else counts', () => {
    expect(picksPath()).toBe('/picks');
    expect(picksPath(3)).toBe('/picks?round=3');
    expect(placeIn('3')).toBe(3);
    expect(placeIn('99')).toBe(99);
    for (const other of [undefined, '', '0', '03', '100', '-1', '1.5', 'three', ['3', '4']]) {
      expect(placeIn(other)).toBeUndefined();
    }
  });
});

describe('the choice of a round', () => {
  const pathsOf = (rounds: readonly PoolRound[], place?: number) => {
    const { round, before, after } = chooseRound(rounds, place, 'k7qp4dxm');
    return { shown: round && rounds.indexOf(round) + 1, before: before?.path, after: after?.path };
  };

  it('is the current one without a place, with the way to the next one that takes picks', () => {
    expect(pathsOf(officeRounds)).toEqual({
      shown: 2,
      before: undefined,
      after: '/p/k7qp4dxm/picks?round=3',
    });
    expect(chooseRound(officeRounds, undefined, 'k7qp4dxm').after?.round).toBe(officeRounds[2]);
  });

  it('is the one asked for, with the way back to the current one', () => {
    expect(pathsOf(officeRounds, 3)).toEqual({
      shown: 3,
      before: '/p/k7qp4dxm/picks',
      after: undefined,
    });
    expect(pathsOf(officeRounds, 7)).toEqual({
      shown: 7,
      before: '/p/k7qp4dxm/picks?round=3',
      after: undefined,
    });
    expect(pathsOf(officeRounds, 1)).toEqual({
      shown: 1,
      before: undefined,
      after: '/p/k7qp4dxm/picks',
    });
  });

  it('is the current one for a place that is not there, and none while no match is open', () => {
    expect(pathsOf(officeRounds, 8).shown).toBe(2);
    expect(pathsOf(familyRounds)).toEqual({
      shown: undefined,
      before: undefined,
      after: undefined,
    });
    expect(pathsOf(familyRounds, 1).shown).toBe(1);
  });
});
