import { describe, expect, it } from 'vitest';
import { testLocale } from '../../test/locale.ts';
import { euro } from '../../test/seasons.ts';
import { roundNames } from './round-names.ts';

describe('the names of the rounds', () => {
  it('count the matchdays, and call the others by what they are', async () => {
    const nameOf = await roundNames();

    expect(euro.stages.flatMap((stage) => stage.rounds.map(nameOf))).toEqual([
      'Matchday 1',
      'Matchday 2',
      'Matchday 3',
      'Quarter-finals',
      'Semi-finals',
      'Third place',
      'Final',
    ]);
    expect(nameOf({ kind: 'round_of_32', position: 1 })).toBe('Round of 32');
    expect(nameOf({ kind: 'round_of_16', position: 2 })).toBe('Round of 16');
  });

  it('are the ones that Spanish uses', async () => {
    testLocale.current = 'es';
    const nameOf = await roundNames();

    expect(nameOf({ kind: 'matchday', position: 38 })).toBe('Jornada 38');
    expect(nameOf({ kind: 'round_of_32', position: 1 })).toBe('Dieciseisavos de final');
    expect(nameOf({ kind: 'round_of_16', position: 2 })).toBe('Octavos de final');
  });
});
