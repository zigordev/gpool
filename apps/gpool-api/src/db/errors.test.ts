import { describe, expect, it } from 'vitest';
import { breaksUnique } from './errors.ts';

function violation(code: string, constraint: string): Error {
  return Object.assign(new Error('duplicate key'), { code, constraint });
}

describe('breaksUnique', () => {
  it('knows the constraint a write broke, on its own and inside the error of Drizzle', () => {
    const own = violation('23505', 'teams_season_id_name_en_key');

    expect(breaksUnique(own, 'teams_season_id_name_en_key')).toBe(true);
    expect(
      breaksUnique(new Error('Failed query', { cause: own }), 'teams_season_id_name_en_key')
    ).toBe(true);
  });

  it('says no to another constraint, to another kind of error, and to what is no error', () => {
    expect(breaksUnique(violation('23505', 'other_key'), 'teams_season_id_name_en_key')).toBe(
      false
    );
    expect(breaksUnique(violation('23503', 'other_key'), 'other_key')).toBe(false);
    expect(breaksUnique(new Error('offline'), 'other_key')).toBe(false);
    expect(breaksUnique('offline', 'other_key')).toBe(false);
  });
});
