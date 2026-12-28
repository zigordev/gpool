import { describe, expect, it } from 'vitest';
import { headingOf } from './headings.ts';

describe('the headings of a list of matches', () => {
  it.each([
    ['Matchday 2', 2],
    ['Matchday 2 of 3', 2],
    ['Jornada 2', 2],
    ['JORNADA 2:', 2],
    ['2ª jornada', 2],
    ['Fecha 2', 2],
    ['Round 2', 2],
  ])('knows %s as a matchday', (text, position) => {
    expect(headingOf(text)).toEqual({ stage: 'table', kind: 'matchday', position });
  });

  it.each(['Group A', 'Grupo F', 'Group stage', 'Fase de grupos'])(
    'knows %s as a part of the table stage',
    (text) => {
      expect(headingOf(text)).toEqual({ stage: 'table' });
    }
  );

  it.each(['Knockout stage', 'Knockout phase', 'Segunda fase', 'Fase final', 'Eliminatorias'])(
    'knows %s as the knockout stage',
    (text) => {
      expect(headingOf(text)).toEqual({ stage: 'knockout' });
    }
  );

  it.each([
    ['Round of 32', 'round_of_32'],
    ['Dieciseisavos de final', 'round_of_32'],
    ['1/16 de final', 'round_of_32'],
    ['Round of 16', 'round_of_16'],
    ['Last 16', 'round_of_16'],
    ['Octavos', 'round_of_16'],
    ['1/8 de final', 'round_of_16'],
    ['Quarter-finals', 'quarter_finals'],
    ['Quarterfinal 3', 'quarter_finals'],
    ['Cuartos de final', 'quarter_finals'],
    ['Semi-finals', 'semi_finals'],
    ['Semifinales', 'semi_finals'],
    ['Match for third place', 'third_place'],
    ['Third place play-off', 'third_place'],
    ['Bronze final', 'third_place'],
    ['Tercer puesto', 'third_place'],
    ['Partido por el tercer puesto', 'third_place'],
    ['Tercer y cuarto puesto', 'third_place'],
    ['Final', 'final'],
    ['La final', 'final'],
  ])('knows %s', (text, kind) => {
    expect(headingOf(text)).toEqual({ stage: 'knockout', kind });
  });

  it.each(['Spain', 'Group stage draw', 'Finland', 'Olympiastadion', 'The final score', ''])(
    'takes %s for no heading',
    (text) => {
      expect(headingOf(text)).toBe(undefined);
    }
  );
});
