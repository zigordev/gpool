import { describe, expect, it } from 'vitest';
import {
  draftOf,
  endingOf,
  finalScoreOf,
  type Goals,
  playedOf,
  type ResultDraft,
  type Score,
} from './results.ts';

const goals = (home: number, away: number): Score => ({ home, away });
const open: Goals = { home: null, away: null };

function draft(changes: Partial<ResultDraft>): ResultDraft {
  return { ...draftOf(null), ...changes };
}

describe('a result that was saved', () => {
  const won = { afterNinetyMinutes: goals(2, 1), afterExtraTime: null, shootOut: null };
  const later = { afterNinetyMinutes: goals(1, 1), afterExtraTime: goals(1, 2), shootOut: null };
  const kicks = { ...later, afterExtraTime: goals(2, 2), shootOut: goals(4, 2) };
  const atOnce = { ...kicks, afterExtraTime: null };

  it('ended after 90 minutes, after extra time or on penalties', () => {
    expect([won, later, kicks, atOnce].map(endingOf)).toEqual([
      'ninety_minutes',
      'extra_time',
      'shoot_out',
      'shoot_out',
    ]);
  });

  it('has the goals of the whole match', () => {
    expect([won, later, kicks, atOnce].map(finalScoreOf)).toEqual([
      goals(2, 1),
      goals(1, 2),
      goals(2, 2),
      goals(1, 1),
    ]);
  });

  it('is the same again after nobody changed it in the form', () => {
    for (const result of [won, later, kicks, atOnce]) {
      expect(playedOf(draftOf(result), 'knockout')).toEqual(result);
    }
  });
});

describe('a result as someone enters it', () => {
  it('needs the goals of both teams', () => {
    expect(playedOf(draft({}), 'table')).toBe('goals_missing');
    expect(playedOf(draft({ afterNinetyMinutes: { home: 1, away: null } }), 'table')).toBe(
      'goals_missing'
    );
  });

  it('may be a draw in a group, and says nothing there of what follows one', () => {
    const level = draft({ ending: 'shoot_out', afterNinetyMinutes: goals(1, 1) });

    expect(playedOf(level, 'table')).toEqual({
      afterNinetyMinutes: goals(1, 1),
      afterExtraTime: null,
      shootOut: null,
    });
  });

  it('needs a winner in a knockout match', () => {
    const level = { afterNinetyMinutes: goals(1, 1) };

    expect(playedOf(draft(level), 'knockout')).toBe('winner_missing');
    expect(playedOf(draft({ ...level, ending: 'extra_time' }), 'knockout')).toBe('winner_missing');
    expect(
      playedOf(draft({ ...level, ending: 'extra_time', afterExtraTime: goals(2, 2) }), 'knockout')
    ).toBe('winner_missing');
    expect(
      playedOf(draft({ ...level, ending: 'shoot_out', shootOut: goals(3, 3) }), 'knockout')
    ).toBe('shoot_out_level');
  });

  it('has extra time only after a draw, and never fewer goals after it', () => {
    const later = { ending: 'extra_time', afterExtraTime: goals(1, 2) } as const;

    expect(playedOf(draft({ ...later, afterNinetyMinutes: goals(1, 0) }), 'knockout')).toBe(
      'no_extra_time'
    );
    expect(playedOf(draft({ ...later, afterNinetyMinutes: goals(2, 2) }), 'knockout')).toBe(
      'fewer_goals'
    );
  });

  it('has penalties only after a draw, with or without extra time', () => {
    const kicks = { ending: 'shoot_out', afterNinetyMinutes: goals(0, 0) } as const;

    expect(playedOf(draft({ ...kicks, shootOut: goals(5, 4) }), 'knockout')).toEqual({
      afterNinetyMinutes: goals(0, 0),
      afterExtraTime: null,
      shootOut: goals(5, 4),
    });
    expect(
      playedOf(draft({ ...kicks, afterExtraTime: goals(1, 0), shootOut: goals(5, 4) }), 'knockout')
    ).toBe('no_shoot_out');
  });

  it('needs every number that it shows', () => {
    const kicks = { ending: 'shoot_out', afterNinetyMinutes: goals(0, 0) } as const;

    expect(playedOf(draft(kicks), 'knockout')).toBe('goals_missing');
    expect(
      playedOf(draft({ ...kicks, afterExtraTime: open, shootOut: goals(5, 4) }), 'knockout')
    ).toBe('goals_missing');
  });
});
