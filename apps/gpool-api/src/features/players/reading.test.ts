import { describe, expect, it } from 'vitest';
import { type KnownPlayer, readPlayers } from './reading.ts';

function read(text: string, squad: readonly KnownPlayer[] = []): string[] {
  return readPlayers(text, squad).players.map(
    ({ shirtNumber, position, name }) => `${shirtNumber ?? '-'} ${position} ${name}`
  );
}

function problems(text: string, squad: readonly KnownPlayer[] = []): string[] {
  return readPlayers(text, squad).problems.map(({ line, text, code }) => `${line} ${code} ${text}`);
}

describe('reading a squad', () => {
  it.each([
    ['the position after a comma', 'Unai Simón, GK', '- goalkeeper Unai Simón'],
    ['the position first', 'GK Unai Simón', '- goalkeeper Unai Simón'],
    ['the number and the position first', '23 GK Unai Simón', '23 goalkeeper Unai Simón'],
    ['the position in brackets', '23. Unai Simón (GK)', '23 goalkeeper Unai Simón'],
    ['a dash before the position', '23 Unai Simón - Portero', '23 goalkeeper Unai Simón'],
    ['the position as the last word', 'Unai Simón portero', '- goalkeeper Unai Simón'],
    ['commas between all of it', '23, Unai Simón, GK', '23 goalkeeper Unai Simón'],
    ['the number last', 'Unai Simón, GK, 23', '23 goalkeeper Unai Simón'],
    ['the club behind it', '23, GK, Unai Simón, Athletic Club', '23 goalkeeper Unai Simón'],
    ['a dash inside the name', 'DF Kim Min-jae', '- defender Kim Min-jae'],
    ['an apostrophe', 'Centrocampista: N’Golo Kanté', '- midfielder N’Golo Kanté'],
    [
      'a name that starts like a code',
      'Alessandro Del Piero, FW',
      '- forward Alessandro Del Piero',
    ],
    ['the same at the start', 'Del Piero, delantero', '- forward Del Piero'],
    ['a name that is also a position', 'Juan Portero, MF', '- midfielder Juan Portero'],
    ['the short form of junior', 'FW Vinícius Jr.', '- forward Vinícius Jr.'],
    ['the mark of a captain', 'MF Rodri (C)*', '- midfielder Rodri'],
    ['the word for a captain', '16 MF Rodri - Capitán', '16 midfielder Rodri'],
    [
      'the same in English, before the position',
      'Leah Williamson captain DF',
      '- defender Leah Williamson',
    ],
    ['the number zero, which nobody wears', '0 GK Unai Simón', '- goalkeeper Unai Simón'],
  ])('takes one player per line, with %s', (_, text, player) => {
    expect(read(text)).toEqual([player]);
    expect(problems(text)).toEqual([]);
  });

  it('takes a position on a line of its own, with its players below', () => {
    const text = [
      'Goalkeepers',
      '1 David Raya (Arsenal)',
      'Unai Simón',
      '',
      'DEFENDERS (2):',
      '- Pau Cubarsí',
      '• Dani Vivian [a]',
      'Midfielders',
      'Rodri, Pedri and Fabián Ruiz',
    ].join('\r\n');

    expect(read(text)).toEqual([
      '1 goalkeeper David Raya',
      '- goalkeeper Unai Simón',
      '- defender Pau Cubarsí',
      '- defender Dani Vivian',
      '- midfielder Rodri',
      '- midfielder Pedri',
      '- midfielder Fabián Ruiz',
    ]);
    expect(problems(text)).toEqual([]);
  });

  it('takes the list of a Spanish newspaper', () => {
    const text = [
      'Porteros: David Raya (Arsenal), Unai Simón (Athletic Club) y Álex Remiro (Real Sociedad).',
      'Delanteros: Mikel Oyarzabal, Lamine Yamal e Iago Aspas.',
    ].join('\n');

    expect(read(text)).toEqual([
      '- goalkeeper David Raya',
      '- goalkeeper Unai Simón',
      '- goalkeeper Álex Remiro',
      '- forward Mikel Oyarzabal',
      '- forward Lamine Yamal',
      '- forward Iago Aspas',
    ]);
    expect(problems(text)).toEqual([]);
  });

  it('takes the parts of a team, as Gpool itself names them in Spanish', () => {
    const text = [
      'Portería: Cata Coll',
      'Defensa: Irene Paredes',
      'Centro del campo',
      'Aitana Bonmatí',
      'Delantera',
      'Salma Paralluelo',
    ].join('\n');

    expect(read(text)).toEqual([
      '- goalkeeper Cata Coll',
      '- defender Irene Paredes',
      '- midfielder Aitana Bonmatí',
      '- forward Salma Paralluelo',
    ]);
    expect(problems(text)).toEqual([]);
  });

  it('takes the list of a social network, with its little pictures', () => {
    const text = [
      '🧤 PORTEROS:',
      '🇪🇸 Unai Simón',
      '🛡️ DEFENSORES: Pau Cubarsí, Dani Vivian',
      '⚽️ Atacantes:',
      '7️⃣ Ferran Torres',
    ].join('\n');

    expect(read(text)).toEqual([
      '- goalkeeper Unai Simón',
      '- defender Pau Cubarsí',
      '- defender Dani Vivian',
      '7 forward Ferran Torres',
    ]);
    expect(problems(text)).toEqual([]);
  });

  it("takes the table of the English Wikipedia, with its head and without the players' ages", () => {
    const text = [
      'No.\tPos.\tPlayer\tDate of birth (age)\tCaps\tGoals\tClub',
      '1\tGK\tMatěj Kovář\t17 May 2000 (aged 26)\t20\t0\t PSV Eindhoven',
      '22\tMF\tTomáš Souček (captain)\t27 February 1995 (aged 31)\t89\t17\t West Ham United',
      '\tFW\tPatrik Schick\t24 January 1996 (aged 30)\t52\t25\t Bayer Leverkusen',
    ].join('\n');

    expect(read(text)).toEqual([
      '1 goalkeeper Matěj Kovář',
      '22 midfielder Tomáš Souček',
      '- forward Patrik Schick',
    ]);
    expect(problems(text)).toEqual([]);
  });

  it('takes the table of the Spanish Wikipedia, and leaves the coach out', () => {
    const text = [
      '#\tNombre\tPosición\tEdad\tPJ Sel\tG\tClub',
      '1\tRaúl Rangel\tPortero\t26 años\t14\t0\t Guadalajara',
      '4\tEdson Álvarez Capitán\tCentrocampista\t28 años\t98\t7\tBandera de Turquía Fenerbahçe',
      '9\tRaúl Jiménez\tDelantero\t35 años\t124\t45\t Fulham',
      'D. T.\tJavier Aguirre',
    ].join('\n');

    expect(read(text)).toEqual([
      '1 goalkeeper Raúl Rangel',
      '4 midfielder Edson Álvarez',
      '9 forward Raúl Jiménez',
    ]);
    expect(problems(text)).toEqual([]);
  });

  it('knows the head of a table that does not name its players', () => {
    const text = '#\t\tPosición\tEdad\tClub\n1\tGregor Kobel\tPortero\t28 años\tDortmund';

    expect(read(text)).toEqual(['1 goalkeeper Gregor Kobel']);
    expect(problems(text)).toEqual([]);
  });

  it('leaves a coach out of a typed list too', () => {
    expect(read('Coach: Luis de la Fuente\nGK David Raya\nEntrenadora: Sonia Bermúdez')).toEqual([
      '- goalkeeper David Raya',
    ]);
  });

  it('names each player without a position', () => {
    const text = 'GK David Raya\nDani Vivian\nPedri';

    expect(problems(text)).toEqual(['2 position_missing Dani Vivian', '3 position_missing Pedri']);
    expect(read(text)).toEqual(['- goalkeeper David Raya']);
  });

  it('says it once when the list holds no position at all', () => {
    expect(problems('David Raya\nDani Vivian\nPedri')).toEqual(['1 position_missing David Raya']);
  });

  it('names a heading that is no position, and leaves out who has none below it', () => {
    const text = [
      'Porteros:',
      'Unai Simón',
      'Suplentes: David Raya, Joan García',
      'Pau Cubarsí',
      '4 DF Dani Vivian',
      'Delanteros:',
      'Ferran Torres',
    ].join('\n');

    expect(problems(text)).toEqual(['3 position_unknown Suplentes']);
    expect(read(text)).toEqual([
      '- goalkeeper Unai Simón',
      '4 defender Dani Vivian',
      '- forward Ferran Torres',
    ]);
  });

  it('names a player and a number that are there already, in the squad or in the list', () => {
    const squad = [{ name: 'Álex Remiro', shirtNumber: 13 }];
    const text =
      'GK alex remiro\n13 GK David Raya\n1 GK Unai Simón\n1 GK Joan García\nGK Unai Simon';

    expect(problems(text, squad)).toEqual([
      '1 player_twice alex remiro',
      '2 number_twice David Raya',
      '4 number_twice Joan García',
      '5 player_twice Unai Simon',
    ]);
    expect(read(text, squad)).toEqual(['1 goalkeeper Unai Simón']);
  });

  it('names a line without a name, and one that is too long for a name', () => {
    const long = `${'Unai '.repeat(13)}Simón`;

    expect(problems(`GK David Raya\n12 GK\nGK ${long}\nGK 14`)).toEqual([
      '2 name_missing 12 GK',
      `3 name_too_long ${long}`,
      '4 name_missing GK 14',
    ]);
  });

  it('ignores marks that nobody sees, and finds nothing in an empty list', () => {
    expect(read('\uFEFFGK\u00A0Unai\u00A0Sim\u00ADón\u200B')).toEqual(['- goalkeeper Unai Simón']);
    expect(readPlayers(' \n\t\n', [])).toEqual({ players: [], problems: [] });
  });
});
