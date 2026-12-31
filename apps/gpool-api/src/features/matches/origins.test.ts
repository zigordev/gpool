import { describe, expect, it } from 'vitest';
import { numbersIn, originIn, originOf, tidySign } from './origins.ts';

describe('where a team comes from', () => {
  it.each([
    ['1A', ['1A', '1 a', 'A1', 'Winner Group A', 'Winner of Group A', 'Winner A', '1st Group A']],
    ['1A', ['First-placed team in Group A', 'Group A winners', 'Group A 1st place']],
    ['1A', ['1.º Grupo A', '1º A', '1° Grupo A', '1ro Grupo A', 'Primero del Grupo A']],
    ['1A', ['Ganador Grupo A', 'Primer clasificado del Grupo A']],
    ['2B', ['2B', 'Runner-up Group B', 'Runners-up Group B', 'Runner up B', '2nd Group B']],
    ['2B', ['Group B runners-up', '2.º Grupo B', '2do Grupo B', 'Segundo del Grupo B']],
    ['3ADEF', ['3A/D/E/F', '3ADEF', '3 A/D/E/F', '3A/3D/3E/3F', '3rd Group A/D/E/F']],
    ['3ADEF', ['3rd A / D / E / F', 'Best third-placed team from Group A/D/E/F']],
    ['3ADEF', ['Group A/D/E/F third place', '3.º Grupo A/D/E/F', '3rd ADEF']],
    ['3ADEF', ['A3/D3/E3/F3', 'A/D/E/F3', 'ADEF3']],
    ['3ADEF', ['Mejor tercero de los grupos A/D/E/F', 'Third place F/E/D/A']],
    ['W37', ['W37', 'w 37', 'G37', 'Winner Match 37', 'Winners of match 37', 'Winner M37']],
    ['W37', ['Winner of the match 37', 'Match 37 winner', 'Winner 37', 'Winner #37']],
    ['W37', ['Ganador del partido 37', 'Ganador Partido 37', 'Ganador P37', 'Vencedor 37']],
    ['L49', ['L49', 'P49', 'RU49', 'Loser Match 49', 'Losers of match 49', 'Match 49 loser']],
    ['L49', ['Runner-up Match 49', 'Perdedor del partido 49', 'Perdedor Partido 49']],
  ])('is %s, however it is written', (origin, names) => {
    expect(names.map((name) => [name, originOf(name)])).toEqual(
      names.map((name) => [name, origin])
    );
  });

  it.each([
    ...['Winner semi-final 1', 'Winner QF1', 'Ganador semifinal 1', 'Winner Group 1'],
    ...['3rd Match 37', 'Loser Group A', 'Winner', 'Third place', 'Group A', '37', 'TBD', '?'],
    ...['Spain', 'Fiji', '2 Fiji', '2nd half', '3rd leg', 'Winner Belgium', 'Winner Match 0', '5A'],
    ...['Fiji 2', 'Hide1', 'A1/B2', 'A5'],
    ...['Winner Group A Runner-up Group B', 'Winner Match 37 Match 38'],
  ])('is nowhere to be read in %s', (name) => {
    expect(originOf(name)).toBeUndefined();
  });

  it('tells a place in a group from the winner or the loser of a match', () => {
    expect(originIn('1A')).toEqual({ from: 'group', place: 1, groups: ['A'] });
    expect(originIn('3ADEF')).toEqual({ from: 'group', place: 3, groups: ['A', 'D', 'E', 'F'] });
    expect(originIn('W37')).toEqual({ from: 'winner', match: 37 });
    expect(originIn('L101')).toEqual({ from: 'loser', match: 101 });
  });

  it('names each group once, in the order of the letters', () => {
    expect(['3FEDA', '3AAB', '1A', 'W37', 'L101'].map(tidySign)).toEqual([
      '3ADEF',
      '3AB',
      '1A',
      'W37',
      'L101',
    ]);
  });
});

describe('the number of a match', () => {
  it.each([
    ...['Match 37', 'Partido 37', 'game 37', 'Match #37', 'Match no. 37', 'Partido n.º 37'],
    ...['M37', '#37', '1A v 2C (Match 37)', 'Match 37 1A v 2C', '1A v 2C, M37'],
    ...['Match 37 Winner Group A v Runner-up Group C', 'Match 37: Winner A v Runner-up C'],
    ...['Runner-up Group A Match 37 Runner-up Group B', 'Winner Match 12 Match 37 Winner Match 13'],
    ...['Winner 12 Match 37 Winner 13', 'Match 37 Winner QF1 v Winner QF2'],
    ...['#37 Ganador del grupo A - Segundo del grupo C', 'Partido 37 Ganador P35 - Ganador P36'],
  ])('is read from %s', (text) => {
    expect(numbersIn(text).numbers).toEqual([37]);
  });

  it.each([
    ...['Winner Match 37 v Winner Match 38', 'Match 37 winner v Match 38 winner'],
    ...['Match 37 winner, Match 38 winner', 'Partido 37 ganador - Partido 38 ganador'],
    ...['Ganador del partido 37 - Ganador del partido 38', 'Winner of M37 vs Winner of M38'],
    ...['Winner SF Match 1 v Winner SF Match 2', 'Rematch 37', 'Match 1234', 'Match 0', 'M37a'],
  ])('is not in %s, whose words stay as they are', (text) => {
    expect(numbersIn(text)).toEqual({ rest: text, numbers: [] });
  });
});
