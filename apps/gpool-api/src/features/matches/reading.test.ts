import { describe, expect, it } from 'vitest';
import { tournamentPlan } from '../seasons/formats.ts';
import { namesOf } from '../teams/names.ts';
import type { KnownMatch, SeasonSoFar } from './calendar.ts';
import { readMatches } from './reading.ts';

const groups = {
  A: ['Spain', 'Croatia', 'Italy', 'Albania'],
  B: ['Germany', 'Scotland', 'Hungary', 'Switzerland'],
  C: ['England', 'Denmark', 'Serbia', 'South Korea'],
  D: ['France', 'Austria', 'Poland', 'USA'],
};

const season: SeasonSoFar = {
  name: '2028',
  teams: Object.entries(groups).flatMap(([groupId, teams]) =>
    teams.map((name) => ({ id: name, groupId, names: namesOf(name).names }))
  ),
  rounds: tournamentPlan({ teams: 16, thirdPlace: true }).stages.flatMap(
    ({ kind: stage, rounds }) =>
      rounds.map((round, at) => ({
        ...round,
        id: round.kind === 'matchday' ? `matchday ${at + 1}` : round.kind,
        stage,
        position: at + 1,
      }))
  ),
  matches: [],
};

function known(
  id: string,
  roundId: string,
  teams: readonly [string | null, string | null],
  kickOff: string,
  hasResult = false
): KnownMatch {
  const [homeTeamId, awayTeamId] = teams;
  return {
    id,
    roundId,
    homeTeamId,
    awayTeamId,
    homeOrigin: null,
    awayOrigin: null,
    number: null,
    kickOff: Date.parse(kickOff),
    hasResult,
  };
}

function read(text: string, so: Partial<SeasonSoFar> = {}, zone = 'Europe/Madrid'): string[] {
  return readMatches(text, zone, { ...season, ...so }).matches.map(
    ({ matchId, roundId, kickOff, homeTeamId, awayTeamId }) =>
      [
        ...(matchId === null ? [] : [`${matchId}:`]),
        `${roundId}, ${kickOff.replace(/:00\.000Z$/, 'Z')},`,
        `${homeTeamId ?? '?'} - ${awayTeamId ?? '?'}`,
      ].join(' ')
  );
}

function inTree(text: string, so: Partial<SeasonSoFar> = {}): string[] {
  return readMatches(text, 'Europe/Madrid', { ...season, ...so }).matches.map((match) => {
    const { matchId, number, homeTeamId, awayTeamId, homeOrigin, awayOrigin } = match;
    const sides = [
      [homeTeamId, homeOrigin],
      [awayTeamId, awayOrigin],
    ].map((side) => side.filter((part) => part !== null).join(' ') || '?');
    return `${matchId === null ? '' : `${matchId}: `}${number ?? '?'}, ${sides.join(' - ')}`;
  });
}

function problems(text: string, so: Partial<SeasonSoFar> = {}): string[] {
  return readMatches(text, 'Europe/Madrid', { ...season, ...so }).problems.map(
    ({ line, text: quote, code }) => `${line} ${code} ${quote}`
  );
}

describe('reading a list of matches', () => {
  it.each([
    ['the day, the time and the teams', '14/06/2028 21:00 Spain - Croatia'],
    ['the teams first', 'Spain - Croatia, 14 June 2028, 21:00'],
    ['the time in brackets', '14 June 2028: Spain-Croatia (21:00)'],
    ['a colon behind the time', '14 June 2028, 21:00: Spain - Croatia'],
    ['the day in words, in Spanish', 'Miércoles 14 de junio de 2028, 21:00 h: España - Croacia'],
    ['no year', '14 June 21:00 Spain v Croatia'],
    ['the short form of a versus', '14 jun 9 pm Spain vs. Croatia'],
    ['a score in the place of the versus', '14/06 21.00 Spain 3–0 Croatia'],
    ['a score behind the teams', '14 June 21:00 Spain-Croatia 3-0'],
    ['a score before the day', 'Spain v Croatia 2–2 June 14 21:00'],
    ['a score before the day of the week', 'Spain : Croatia 3-0 Wednesday 14 June 21:00'],
    ['commas between its parts', '14/06/2028,21:00,Spain,Croatia'],
    ['quotes around its parts', '"14/06/2028","21:00:00","Spain","Croatia"'],
    ['quotes around a team and its score', '"14/06/2028","21:00","Spain","Croatia 3-0"'],
    ['the marks of bold text', '14 June 21:00 **Spain** - **Croatia**'],
    ['cells of a table', '14 June 2028\t21:00\tSpain\t3–0\tCroatia\tOlympiastadion, Berlin'],
    ['little pictures', '📅 14 June ⏰ 21:00 🇪🇸 Spain 🆚 Croatia 🇭🇷'],
    ['a stadium behind it', '14 June, 21:00, Spain - Croatia, Olympiastadion'],
    ['the time before the day', '21:00 June 14 Spain - Croatia'],
    ['a comma behind the day of the week', '1. 21:00 Wed, 14 June Spain\tCroatia\tOslo, Norway'],
    ['the time between the teams', '14 June Spain 21:00 Croatia'],
    ['the mark of a list, and no space around the hyphen', '- Spain-Croatia 14 June 21:00'],
    ['the day of the week behind the teams', 'Spain - Croatia Wednesday 14 June 21:00'],
    ['the short day of the week, in Spanish', 'España - Croacia mié 14 jun 21h'],
  ])('takes one match per line, with %s', (_, text) => {
    expect(read(text)).toEqual(['matchday 1, 2028-06-14T19:00Z, Spain - Croatia']);
    expect(problems(text)).toEqual([]);
  });

  it('takes a day on a line of its own, for the matches below it', () => {
    const text = [
      'Jornada 1',
      'Miércoles 14 de junio',
      '18:00 Italia - Albania',
      '21:00 España - Croacia',
      '',
      'Jueves 15 de junio',
      '21:00 Alemania - Escocia',
    ].join('\r\n');

    expect(read(text)).toEqual([
      'matchday 1, 2028-06-14T16:00Z, Italy - Albania',
      'matchday 1, 2028-06-14T19:00Z, Spain - Croatia',
      'matchday 1, 2028-06-15T19:00Z, Germany - Scotland',
    ]);
    expect(problems(text)).toEqual([]);
  });

  it('takes the boxes of the English Wikipedia, with their goals and referees', () => {
    const text = [
      'Matchday 1',
      '14 June 2028',
      '21:00 CEST (UTC+2)',
      'Spain \t3–0\t Croatia',
      '',
      'Morata 29′',
      'Fabián 32′',
      'Report',
      '',
      'Olympiastadion, Berlin',
      'Attendance: 68,844',
      'Referee: Michael Oliver (England)',
      '15 June 2028',
      '18:00 BST (UTC+1)',
      'Italy \tMatch 2\t Albania',
      '',
      'Westfalenstadion, Dortmund',
    ].join('\n');

    expect(read(text)).toEqual([
      'matchday 1, 2028-06-14T19:00Z, Spain - Croatia',
      'matchday 1, 2028-06-15T17:00Z, Italy - Albania',
    ]);
    expect(problems(text)).toEqual([]);
  });

  it('takes the boxes of the Spanish Wikipedia, with the time below the teams', () => {
    const text = [
      'Grupo A',
      '[editar]',
      'Equipo\tPts\tPJ\tPG\tPE\tPP\tGF\tGC\tDif',
      'Bandera de España España\t3\t1\t1\t0\t0\t3\t0\t+3',
      '14 de junio\tEspaña Bandera de España\t',
      '3:0 (3:0)',
      'Bandera de Croacia Croacia\tEstadio Olímpico, Berlín\t',
      "12:00 (UTC-4)\tMorata Anotado en el minuto 29 29'\tReporte\t\tAsistencia: 68 844 espectadores",
      'Árbitro(s): Bandera de Inglaterra Michael Oliver',
      'VAR: Bandera de Francia Jérôme Brisard',
      '15 de junio\tItalia Bandera de Italia\t',
      'Partido 2',
      'Bandera de Albania Albania\tWestfalenstadion, Dortmund\t',
      '15:00 (UTC-4)\t\tReporte\t\t',
    ].join('\n');

    expect(read(text)).toEqual([
      'matchday 1, 2028-06-14T16:00Z, Spain - Croatia',
      'matchday 1, 2028-06-15T19:00Z, Italy - Albania',
    ]);
    expect(problems(text)).toEqual([]);
  });

  it('takes a match once that a line-up repeats below its box', () => {
    const text = [
      'España vs. Croacia',
      '14 de junio de 2028\tEspaña Bandera de España\t',
      '3:0',
      'Bandera de Croacia Croacia\tEstadio Olímpico, Berlín\t',
      '12:00 (UTC-4)\t\tReporte\t\tAsistencia: 68 844 espectadores',
      'España',
      'Bandera de España',
      'España',
      '3',
      'Bandera de Croacia',
      'Croacia',
      '0',
      '14 de junio, 12:00 (UTC-4)',
      'Estadio Olímpico, Berlín — 68 844 espectadores',
      '23\tGuardameta\tUnai Simón\t',
      'Entrenador\tBandera de España Luis de la Fuente',
    ].join('\n');

    expect(read(text)).toEqual(['matchday 1, 2028-06-14T16:00Z, Spain - Croatia']);
    expect(problems(text)).toEqual([]);
  });

  it('takes the cards of a sports app, one name per line', () => {
    const text = [
      'Wed, 14 Jun',
      '18:00',
      'Italy',
      'Albania',
      '21:00',
      'Spain',
      'Croatia',
      'Thu, 15 Jun',
      '21:00',
      'Germany',
      'Scotland',
    ].join('\n');

    expect(read(text)).toEqual([
      'matchday 1, 2028-06-14T16:00Z, Italy - Albania',
      'matchday 1, 2028-06-14T19:00Z, Spain - Croatia',
      'matchday 1, 2028-06-15T19:00Z, Germany - Scotland',
    ]);
    expect(problems(text)).toEqual([]);
  });

  it('knows a team by any name of its country', () => {
    expect(read('14 June 21:00 Korea Republic - Inglaterra\n15 June 21:00 EEUU - Polonia')).toEqual(
      [
        'matchday 1, 2028-06-14T19:00Z, South Korea - England',
        'matchday 1, 2028-06-15T19:00Z, USA - Poland',
      ]
    );
  });

  it.each([
    ['Guinea vs Guinea-Bissau', 'Guinea - Guinea-Bissau'],
    ['- Guinea-Guinea-Bissau', 'Guinea - Guinea-Bissau'],
    ['Guinea-Bissau-Guinea', 'Guinea-Bissau - Guinea'],
    ['Leeds - Sheffield Wednesday', 'Leeds - Sheffield Wednesday'],
    ['Leeds-Sheffield Wednesday Wed', 'Leeds - Sheffield Wednesday'],
  ])('leaves the teams of %s their whole names', (text, match) => {
    const teams = ['Guinea', 'Guinea-Bissau', 'Leeds', 'Sheffield Wednesday'].map((name) => ({
      id: name,
      groupId: 'A',
      names: { en: name, es: name },
    }));

    expect(read(`${text} 14 June 21:00`, { teams })).toEqual([
      `matchday 1, 2028-06-14T19:00Z, ${match}`,
    ]);
  });

  it('takes the time zone of the page for times that name none', () => {
    expect(read('14/06 21:00 Spain - Croatia', {}, '-04:00')).toEqual([
      'matchday 1, 2028-06-15T01:00Z, Spain - Croatia',
    ]);
  });

  it('takes the time zone that the text gives for all of its times', () => {
    const text = 'All times are local (UTC−3).\n14 June\n13:00 Spain - Croatia';

    expect(read(text)).toEqual(['matchday 1, 2028-06-14T16:00Z, Spain - Croatia']);
  });

  it('says whether it needed the time zone of the page', () => {
    const own = '14 June 13:00 (UTC−3) Spain - Croatia';
    const none = '15 June 13:00 Italy - Albania';

    expect(readMatches(own, 'UTC', season).timeZoneUsed).toBe(false);
    expect(readMatches(`${none}\n${own}`, 'UTC', season).timeZoneUsed).toBe(true);
  });

  it("takes the year from the season's name, and from two years the right one", () => {
    const winter = { name: '2028-29' };

    expect(read('14 December 21:00 Spain - Croatia', winter)).toEqual([
      'matchday 1, 2028-12-14T20:00Z, Spain - Croatia',
    ]);
    expect(read('14 January 21:00 Spain - Croatia', winter)).toEqual([
      'matchday 1, 2029-01-14T20:00Z, Spain - Croatia',
    ]);
  });

  it('leaves out the tables of a group, and everything else that is no match', () => {
    const text = [
      'Group A',
      'Pos\tTeam\tPld\tW\tD\tL\tGF\tGA\tGD\tPts',
      '1\tSpain\t3\t3\t0\t0\t5\t0\t+5\t9',
      '2\tItaly\t3\t1\t1\t1\t3\t3\t0\t4',
      'Spain beat Croatia in their first match, which 68,844 people saw.',
      '14 June 2028 21:00 Spain - Croatia',
    ].join('\n');

    expect(read(text)).toEqual(['matchday 1, 2028-06-14T19:00Z, Spain - Croatia']);
    expect(problems(text)).toEqual([]);
  });

  it('leaves a line out that is far too long for a match', () => {
    const text = `${'- '.repeat(20_000)}\n14 June 21:00 Spain - Croatia`;

    expect(read(text)).toHaveLength(1);
    expect(problems(text)).toEqual([]);
  });

  it('finds nothing in a text without matches, and says nothing about its lines', () => {
    expect(readMatches('Hello\nSpain\n14 June', 'UTC', season)).toEqual({
      matches: [],
      unchanged: 0,
      timeZoneUsed: false,
      problems: [],
    });
  });

  it('takes a match once that stands in the list twice', () => {
    const line = '14 June 21:00 Spain - Croatia';

    expect(read(`${line}\n${line}`)).toHaveLength(1);
  });
});

describe('what a list of matches gets wrong', () => {
  it('names a team once that the season does not have', () => {
    const text = [
      '14 June 21:00 Spain - Croatia',
      '15 June 21:00 Atlantis - Italy',
      '19 June 21:00 Spain - Atlantis',
    ].join('\n');

    expect(problems(text)).toEqual(['2 team_unknown Atlantis']);
    expect(read(text)).toHaveLength(1);
  });

  it.each([
    ['no space around the hyphen', '14 June 21:00 Spain-Atlantis'],
    ['the mark of a list and a stadium', '- Mié 14 jun 21:00 Atlantis-Italia, Olympiastadion'],
    ['a long line', 'Wednesday 14 June 2028 21:00 Switzerland-Atlantis, Olympiastadion'],
    ['cells of a table', '14/06/2028\t21:00\tSpain\tAtlantis\tBerlin'],
    ['commas between the parts', '14/06/2028, 21:00, Atlantis, Croatia'],
    ['the country of a stadium', '14 June 21:00 Spain-Atlantis, Berlin, Germany'],
    ['the time between the teams', '- 14 June Atlantis 21:00 Croatia'],
  ])('names it too with %s', (_, text) => {
    expect(problems(text)).toEqual(['1 team_unknown Atlantis']);
    expect(read(text)).toEqual([]);
  });

  it('names both names beside a team when either may be the other team', () => {
    expect(problems('14/06\t21:00\tBerlin\tSpain\tAtlantis')).toEqual([
      '1 team_unknown Berlin',
      '1 team_unknown Atlantis',
    ]);
  });

  it('makes no match of two lines that both have a time and a team that is unknown', () => {
    const text = ['14 June', 'Atlantis 18:00 Croatia', 'Spain 21:00 Narnia'].join('\n');

    expect(problems(text)).toEqual(['2 team_unknown Atlantis', '3 team_unknown Narnia']);
    expect(read(text)).toEqual([]);
  });

  it('gives the time of a line with an unknown team to no other match', () => {
    const text = ['14 June', 'Atlantis 18:00 Croatia', 'Spain - Italy'].join('\n');

    expect(problems(text)).toEqual(['2 team_unknown Atlantis', '3 time_missing Spain - Italy']);
    expect(read(text)).toEqual([]);
  });

  it('leaves a match its time when a sentence with a hyphen stands between them', () => {
    const text = ['14 June 2028', '21:00', 'Spain-born referee', 'Spain - Croatia'].join('\n');

    expect(read(text)).toEqual(['matchday 1, 2028-06-14T19:00Z, Spain - Croatia']);
    expect(problems(text)).toEqual([]);
  });

  it('names a match without its time, and one without its day', () => {
    const text = [
      '21:00 Germany - Scotland',
      '14 June 21:00 Spain - Croatia',
      '15 June Italy - Albania',
    ].join('\n');

    expect(problems(text)).toEqual([
      '1 date_missing Germany - Scotland',
      '3 time_missing Italy - Albania',
    ]);
  });

  it('says it once when the list holds no time at all', () => {
    expect(problems('14 June Spain - Croatia\n15 June Italy - Albania')).toEqual([
      '1 time_missing Spain - Croatia',
    ]);
  });

  it.each([
    'Spain - Croatia Thursday 21:00',
    'España-Croacia jue. 21:00',
    '- Spain 21:00 Croatia Thu',
    'Spain - Croatia 3-0 Thursday 21:00',
  ])('names a day of the week without its date, as in %s, though a day stands above', (text) => {
    expect(problems(`Wednesday 14 June\n${text}`)).toEqual([`2 date_unknown ${text}`]);
  });

  it.each([
    ['above a match', ['@', 'Spain - Croatia', '@', 'Italy - Albania']],
    ['above two teams', ['@', 'Spain', 'Croatia', '@', 'Italy', 'Albania']],
    ['below a match', ['Spain - Croatia', '@', 'Italy - Albania', '@']],
    ['below two teams', ['Spain', 'Croatia', '@', 'Italy', 'Albania', '@']],
    ['in the last cell of a row', ['Spain\tCroatia\t@', 'Italy\tAlbania\t@']],
  ])('takes the country of a stadium for no team when it stands %s', (_, lines) => {
    const places = [
      '14 June 2028, 21:00 · Olympiastadion, Berlin, Germany',
      '15 June 2028, 18:00 · MHPArena, Stuttgart, Germany',
    ];
    const text = lines.map((line) => line.replace('@', () => places.shift() ?? '')).join('\n');

    expect(read(text)).toEqual([
      'matchday 1, 2028-06-14T19:00Z, Spain - Croatia',
      'matchday 1, 2028-06-15T16:00Z, Italy - Albania',
    ]);
    expect(problems(text)).toEqual([]);
  });

  it('takes no name for a day of the week that ends like one', () => {
    const text = ['14 June', '18:00 Italy - Albania', 'Viña del Mar', '21:00 Spain - Croatia'];

    expect(read(text.join('\n'))).toEqual([
      'matchday 1, 2028-06-14T16:00Z, Italy - Albania',
      'matchday 1, 2028-06-14T19:00Z, Spain - Croatia',
    ]);
    expect(problems(text.join('\n'))).toEqual([]);
  });

  it.each(['31 June', 'Tomorrow', 'Mañana'])('names %s, which is no day', (day) => {
    expect(problems(`${day}\n21:00 Spain - Croatia`)).toEqual([`1 date_unknown ${day}`]);
  });

  it('names teams of two groups that meet before the groups are over', () => {
    const text = '14 June 21:00 Spain - Germany\n15 June 21:00 Italy - Albania';

    expect(problems(text)).toEqual(['1 groups_differ Spain - Germany']);
  });

  it('names a round that the season does not have', () => {
    expect(problems('Round of 32\n14 June 21:00 Spain - Germany')).toEqual([
      '2 round_unknown Spain - Germany',
    ]);
  });

  it('names a team that plays twice in one round', () => {
    const text = 'Matchday 1\n14 June 21:00 Spain - Croatia\n15 June 21:00 Spain - Italy';

    expect(problems(text)).toEqual(['3 team_busy Spain - Italy']);
  });

  it('names two teams that meet a second time in one group', () => {
    const text = '14 June 21:00 Spain - Croatia\n19 June 21:00 Croatia - Spain';

    expect(problems(text)).toEqual(['2 teams_met Croatia - Spain']);
  });

  it('lets the teams of a league meet as often as its rounds ask for', () => {
    const league = {
      name: '2028-29',
      teams: season.teams.slice(0, 4),
      rounds: [1, 2, 3, 4, 5, 6].map((position) => ({
        id: `matchday ${position}`,
        stage: 'table' as const,
        kind: 'matchday' as const,
        position,
        matchCount: 2,
      })),
    };
    const twice = '2 September 18:00 Spain - Croatia\n3 February 18:00 Croatia - Spain';

    expect(read(twice, league)).toEqual([
      'matchday 1, 2028-09-02T16:00Z, Spain - Croatia',
      'matchday 2, 2029-02-03T17:00Z, Croatia - Spain',
    ]);
    expect(problems(`${twice}\n4 March 18:00 Spain - Croatia`, league)).toEqual([
      '3 teams_met Spain - Croatia',
    ]);
  });

  it('names a match that no longer fits into its round', () => {
    const text = 'Final\n9 July 21:00 Spain - England\n10 July 21:00 France - Germany';

    expect(problems(text)).toEqual(['3 round_full France - Germany']);
  });

  it('names a place that stands for a team in a group, where every team is known', () => {
    expect(problems('Group A\n14 June 21:00 Spain - A2')).toEqual(['2 team_unknown A2']);
  });
});

describe('the round of each match', () => {
  it('finds the matchday by who has played before', () => {
    const text = [
      'Group A',
      '23 June 21:00 Croatia - Italy',
      '23 June 21:00 Albania - Spain',
      '14 June 21:00 Spain - Croatia',
      '19 June 18:00 Croatia - Albania',
      '15 June 21:00 Italy - Albania',
      '19 June 21:00 Spain - Italy',
    ].join('\n');

    expect(read(text)).toEqual([
      'matchday 1, 2028-06-14T19:00Z, Spain - Croatia',
      'matchday 1, 2028-06-15T19:00Z, Italy - Albania',
      'matchday 2, 2028-06-19T16:00Z, Croatia - Albania',
      'matchday 2, 2028-06-19T19:00Z, Spain - Italy',
      'matchday 3, 2028-06-23T19:00Z, Croatia - Italy',
      'matchday 3, 2028-06-23T19:00Z, Albania - Spain',
    ]);
  });

  it('takes the knockout matches with places that stand for their teams', () => {
    const text = [
      'Quarter-finals',
      '30 June 21:00 Winner Group A - Runner-up Group B',
      '1 July 21:00 1C - 2D',
      'Semi-finals',
      '5 July 21:00 Winner Match 25 – Winner Match 26',
      'Third place',
      '8 July 21:00 TBD - TBD',
      'Final',
      '9 July 21:00 Ganador semifinal 1 - Ganador semifinal 2',
    ].join('\n');

    expect(read(text)).toEqual([
      'quarter_finals, 2028-06-30T19:00Z, ? - ?',
      'quarter_finals, 2028-07-01T19:00Z, ? - ?',
      'semi_finals, 2028-07-05T19:00Z, ? - ?',
      'third_place, 2028-07-08T19:00Z, ? - ?',
      'final, 2028-07-09T19:00Z, ? - ?',
    ]);
    expect(problems(text)).toEqual([]);
  });

  it('fills the knockout rounds by date when no heading names them', () => {
    const text = [
      '14 June 21:00 Spain - Croatia',
      '30 June 21:00 Spain - Scotland',
      '1 July 21:00 England - France',
      '2 July 18:00 Germany - Croatia',
      '2 July 21:00 Austria - Denmark',
      '5 July 21:00 Spain - England',
      '6 July 21:00 Germany - Austria',
      '9 July 18:00 England - Austria',
      '9 July 21:00 Spain - Germany',
    ].join('\n');

    expect(read(text).map((match) => match.split(',')[0])).toEqual([
      'matchday 1',
      ...Array.from({ length: 4 }, () => 'quarter_finals'),
      'semi_finals',
      'semi_finals',
      'third_place',
      'final',
    ]);
  });

  it('knows two teams of one group that meet again in a knockout match', () => {
    const matches = [known('m1', 'matchday 1', ['Spain', 'Croatia'], '2028-06-14T19:00:00Z')];

    expect(read('Final\n9 July 21:00 Croatia - Spain', { matches })).toEqual([
      'final, 2028-07-09T19:00Z, Croatia - Spain',
    ]);
  });

  it('knows it without a heading too, once the group stage is complete', () => {
    const group = [
      ['Spain', 'Croatia'],
      ['Italy', 'Albania'],
      ['Spain', 'Italy'],
      ['Croatia', 'Albania'],
      ['Albania', 'Spain'],
      ['Croatia', 'Italy'],
    ] as const;
    const smallest: Partial<SeasonSoFar> = {
      rounds: season.rounds.map((round) => ({
        ...round,
        matchCount: round.stage === 'table' ? 2 : round.matchCount,
      })),
      matches: group.map((teams, at) =>
        known(`m${at}`, `matchday ${Math.floor(at / 2) + 1}`, teams, `2028-06-1${at}T19:00:00Z`)
      ),
    };

    expect(read('9 July 21:00 Croatia - Spain', smallest)).toEqual([
      'quarter_finals, 2028-07-09T19:00Z, Croatia - Spain',
    ]);
  });
});

describe('a list over matches that Gpool has', () => {
  const opening = known('m1', 'matchday 1', ['Spain', 'Croatia'], '2028-06-14T19:00:00Z');
  const semiFinals = [
    known('s1', 'semi_finals', [null, null], '2028-07-05T19:00:00Z'),
    known('s2', 'semi_finals', [null, null], '2028-07-06T19:00:00Z'),
  ];

  it('counts what stays as it is, whichever team is named first', () => {
    const text = '14 June 21:00 Croatia - Spain\n15 June 21:00 Italy - Albania';

    expect(readMatches(text, 'Europe/Madrid', { ...season, matches: [opening] })).toMatchObject({
      matches: [{ matchId: null, homeTeamId: 'Italy' }],
      unchanged: 1,
      problems: [],
    });
  });

  it('moves a kick-off', () => {
    expect(read('15 June 18:00 Spain - Croatia', { matches: [opening] })).toEqual([
      'm1: matchday 1, 2028-06-15T16:00Z, Spain - Croatia',
    ]);
  });

  it('gives a knockout match its teams, by its kick-off', () => {
    const text = 'Semi-finals\n6 July 21:00 Germany - Austria\n5 July 21:00 Spain - England';

    expect(read(text, { matches: semiFinals })).toEqual([
      's1: semi_finals, 2028-07-05T19:00Z, Spain - England',
      's2: semi_finals, 2028-07-06T19:00Z, Germany - Austria',
    ]);
  });

  it('gives a knockout match the one team that is known', () => {
    const matches = [known('s1', 'semi_finals', ['Spain', null], '2028-07-05T19:00:00Z')];

    expect(read('Semi-finals\n5 July 21:00 Spain - England', { matches })).toEqual([
      's1: semi_finals, 2028-07-05T19:00Z, Spain - England',
    ]);
    expect(read('Semi-finals\n5 July 21:00 Spain - Winner Match 28', { matches })).toEqual([
      's1: semi_finals, 2028-07-05T19:00Z, Spain - ?',
    ]);
    expect(read('Semi-finals\n5 July 21:00 Spain - TBD', { matches })).toEqual([]);
  });

  it('gives a knockout match its second team, on whichever side it stands', () => {
    const matches = [known('s1', 'semi_finals', ['Spain', null], '2028-07-05T19:00:00Z')];

    expect(read('Semi-finals\n5 July 21:00 Winner Match 27 - England', { matches })).toEqual([
      's1: semi_finals, 2028-07-05T19:00Z, Spain - England',
    ]);
    expect(read('Semi-finals\n5 July 21:00 England - Winner Match 28', { matches })).toEqual([
      'semi_finals, 2028-07-05T19:00Z, England - ?',
    ]);
  });

  it('names a team that another match of the round has already, and keeps both matches', () => {
    const matches = [
      known('s1', 'semi_finals', ['Spain', null], '2028-07-05T19:00:00Z'),
      known('s2', 'semi_finals', [null, null], '2028-07-06T19:00:00Z'),
    ];
    const text = 'Semi-finals\n6 July 21:00 Spain - England\n7 July 21:00 France - Germany';

    expect(problems(text, { matches })).toEqual([
      '2 team_busy Spain - England',
      '3 round_full France - Germany',
    ]);
  });

  it('takes a full round whose kick-offs moved for the matches it has', () => {
    const text = 'Semi-finals\n5 July 18:00 Spain - England\n6 July 18:00 Germany - Austria';

    expect(read(text, { matches: semiFinals })).toEqual([
      's1: semi_finals, 2028-07-05T16:00Z, Spain - England',
      's2: semi_finals, 2028-07-06T16:00Z, Germany - Austria',
    ]);
  });

  it('never takes a team out of a match again', () => {
    const match = known('s1', 'semi_finals', ['Spain', 'England'], '2028-07-05T19:00:00Z');
    const text = 'Semi-finals\n5 July 21:00 Winner Match 25 - Winner Match 26';

    expect(inTree(text, { matches: [match] })).toEqual(['s1: ?, Spain W25 - England W26']);
    expect(
      readMatches(text, 'Europe/Madrid', {
        ...season,
        matches: [{ ...match, homeOrigin: 'W25', awayOrigin: 'W26' }],
      })
    ).toMatchObject({ matches: [], unchanged: 1 });
  });

  it('leaves the kick-off of a match alone that has its result', () => {
    const played = { ...opening, hasResult: true };

    expect(
      readMatches('15 June 18:00 Spain - Croatia', 'UTC', { ...season, matches: [played] })
    ).toMatchObject({ matches: [], unchanged: 1, problems: [] });
  });

  it('gives a match that has its result its number and its places, and nothing else', () => {
    const teams = ['Spain', 'England'] as const;
    const played = known('s1', 'semi_finals', teams, '2028-07-05T19:00:00Z', true);
    const numbered = 'Semi-finals\n6 July 18:00 England - Spain (M29)';
    const placed = 'Semi-finals\n5 July 21:00 Winner Match 25 - Winner Match 26';

    expect(inTree(numbered, { matches: [played] })).toEqual(['s1: 29, Spain - England']);
    expect(read(numbered, { matches: [played] })).toEqual([
      's1: semi_finals, 2028-07-05T19:00Z, Spain - England',
    ]);
    expect(inTree(placed, { matches: [played] })).toEqual(['s1: ?, Spain W25 - England W26']);
  });
});

describe('the place of a knockout match in the tree', () => {
  const quarterFinals = [
    ['30 June 2028', '18:00', '25', 'Winner Group A', 'Runner-up Group B'],
    ['1 July 2028', '21:00', '26', '1C', '2D'],
  ] as const;
  const places = ['25, 1A - 2B', '26, 1C - 2D'];

  it.each([
    [
      'between the teams, as in the English Wikipedia',
      ([day, time, number, home, away]: readonly string[]) =>
        `${day}\n${time} CEST (UTC+2)\n${home} \tMatch ${number}\t ${away}\n\nReport\n\nBerlin`,
    ],
    [
      'on a row between them, as in the Spanish Wikipedia',
      ([day, time, number, home, away]: readonly string[]) =>
        `${day}\t${home}\t\nPartido ${number}\n${away}\tBerlín\t\n${time} (UTC+2)\t\tReporte\t\t`,
    ],
    [
      'at the start of the line, as on the page of UEFA',
      ([day, time, number, home, away]: readonly string[]) =>
        `${day}\n${number} ${home} vs ${away} (Berlin, ${time})`,
    ],
    [
      'before a dash, as on the page of FIFA',
      ([day, time, number, home, away]: readonly string[]) =>
        `${day}, ${time}\nMatch ${number} – ${home} v ${away} – Berlin Stadium`,
    ],
    [
      'in brackets behind the teams',
      ([day, time, number, home, away]: readonly string[]) =>
        `${day} ${time} ${home} - ${away} (M${number})`,
    ],
    [
      'above the match, with its day and place',
      ([day, time, number, home, away]: readonly string[]) =>
        `Match ${number} · ${day} · ${time} · Berlin\n${home}\n${away}`,
    ],
    [
      'below the match',
      ([day, time, number, home, away]: readonly string[]) =>
        `${home} - ${away}\n${day}, ${time}\n#${number}`,
    ],
    [
      'in a cell of its own',
      ([day, time, number, home, away]: readonly string[]) =>
        `${number}\t${day}\t${time}\tBerlin\t${home}\t${away}`,
    ],
    [
      'before a comma',
      ([day, time, number, home, away]: readonly string[]) =>
        `${number},${day} ${time},Berlin,${home},${away}`,
    ],
    [
      'before a colon',
      ([day, time, number, home, away]: readonly string[]) =>
        `${day}\n${number}: ${home} v ${away} (${time}, Berlin)`,
    ],
    [
      'before a full stop',
      ([day, time, number, home, away]: readonly string[]) =>
        `${number}. ${day} ${time} ${home} - ${away}`,
    ],
    [
      'behind the day and the time',
      ([day, time, number, home, away]: readonly string[]) =>
        `${day}\t${time}\t${number}\t${home}\t${away}`,
    ],
  ])('takes its number %s', (_, lineOf) => {
    const text = ['Quarter-finals', ...quarterFinals.map(lineOf)].join('\n');

    expect(inTree(text)).toEqual(places);
    expect(problems(text)).toEqual([]);
  });

  it('takes a number before a day for no part of it', () => {
    const text =
      'Quarter-finals\nMatch 25 June 30, 2028 18:00 1A - 2B\nMatch 1 July 2028 21:00 1C - 2D';

    expect(inTree(text)).toEqual(['25, 1A - 2B', '?, 1C - 2D']);
    expect(read(text)).toEqual([
      'quarter_finals, 2028-06-30T16:00Z, ? - ?',
      'quarter_finals, 2028-07-01T19:00Z, ? - ?',
    ]);
  });

  it('takes a place that ends with its digit for no score', () => {
    expect(inTree('Quarter-finals\n30 June 18:00 A1 - 3BCD\n1 July 21:00 C1 – D2')).toEqual([
      '?, 1A - 3BCD',
      '?, 1C - 2D',
    ]);
  });

  it('knows the round of a match by its number', () => {
    const text = '5 July 21:00 Match 29: W25 - W27\n32. 9 July 21:00 W29 - W30';

    expect(read(text)).toEqual([
      'semi_finals, 2028-07-05T19:00Z, ? - ?',
      'final, 2028-07-09T19:00Z, ? - ?',
    ]);
    expect(read(`Quarter-finals\n${text}`)[0]).toContain('quarter_finals');
  });

  it('takes the winners and the losers of other matches', () => {
    const text = [
      'Semi-finals',
      '5 July 21:00 Match 29: Winner Match 25 v Winner Match 27',
      'Semifinales',
      '6 July 21:00 Partido 30: Ganador del partido 26 - Ganador del partido 28',
      'Third place',
      '8 July 21:00 L29 - L30',
      'Final',
      '9 July 21:00 Match 32: W29 - W30',
    ].join('\n');

    expect(inTree(text)).toEqual([
      '29, W25 - W27',
      '30, W26 - W28',
      '?, L29 - L30',
      '32, W29 - W30',
    ]);
  });

  it('leaves a side open that names no place', () => {
    const text = 'Final\n9 July 21:00 Match 32: Winner semi-final 1 - Ganador semifinal 2';

    expect(inTree(text)).toEqual(['32, ? - ?']);
    expect(problems(text)).toEqual([]);
  });

  it('keeps no number for the matches of a group', () => {
    const text = '14 June 21:00 Match 1: Spain - Croatia\n2\t15 June\t21:00\tItaly\tAlbania';

    expect(inTree(text)).toEqual(['?, Spain - Croatia', '?, Italy - Albania']);
  });

  it('takes the numbers above the knockout matches when the group matches have none', () => {
    const text = [
      '14 June 21:00 Spain - Croatia',
      '15 June 21:00 Italy - Albania',
      ...quarterFinals.map(
        ([day, time, number, home, away]) => `Match ${number}\n${day}, ${time}\n${home}\n${away}`
      ),
    ].join('\n');

    expect(inTree(text)).toEqual(['?, Spain - Croatia', '?, Italy - Albania', ...places]);
  });

  it.each([
    [
      'a number that belongs above or below',
      ['30 June 18:00 1A - 2B', 'Match 25', '1 July 21:00 1C - 2D'],
    ],
    ['two numbers in one row', ['30 June 18:00 1A - 2B Match 25 Match 26', '1 July 21:00 1C - 2D']],
    ['the numbers of a plain list', ['1. 30 June 18:00 1A - 2B', '2. 1 July 21:00 1C - 2D']],
  ])('guesses no number from %s', (_, lines) => {
    expect(inTree(['Quarter-finals', ...lines].join('\n'))).toEqual(['?, 1A - 2B', '?, 1C - 2D']);
  });

  it('trusts no count of a list, though some of its numbers would fit', () => {
    const text = [
      'Quarter-finals',
      '25. 30 June 18:00 1A - 2B',
      '7. 30 June 21:00 1B - 2A',
      '26. 1 July 18:00 1C - 2D',
      '3. 1 July 21:00 1D - 2C',
      'Final',
      '12. 9 July 21:00 W29 - W30',
    ].join('\n');

    expect(inTree(text)).toEqual([
      '?, 1A - 2B',
      '?, 1B - 2A',
      '?, 1C - 2D',
      '?, 1D - 2C',
      '?, W29 - W30',
    ]);
  });

  it('takes the numbers of a plain list when other matches name them', () => {
    const text = [
      'Quarter-finals',
      '1. 30 June 18:00 1A - 2B',
      '2. 1 July 21:00 1C - 2D',
      'Final',
      '3. 9 July 21:00 W1 - W2',
    ].join('\n');

    expect(inTree(text)).toEqual(['1, 1A - 2B', '2, 1C - 2D', '?, W1 - W2']);
  });

  it('takes the teams behind a number at the start of a line', () => {
    expect(inTree('Quarter-finals\n30 June 2028\n25 Spain - Scotland (Berlin, 18:00)')).toEqual([
      '25, Spain - Scotland',
    ]);
  });

  it('takes a ranking for no match', () => {
    expect(read('14 June\n1 Spain\n2 Croatia\n21:00 Italy - Albania')).toEqual([
      'matchday 1, 2028-06-14T19:00Z, Italy - Albania',
    ]);
  });

  it('takes the number from a second mention of the match', () => {
    const text = 'Quarter-finals\n30 June 21:00 1A - 2B\n30 June 21:00 Match 25: 1A - 2B';

    expect(inTree(text)).toEqual(['25, 1A - 2B']);
  });
});

describe('a list over the tree that Gpool has', () => {
  function inPlace(
    id: string,
    [number, homeOrigin, awayOrigin]: readonly [number | null, string, string],
    [home, away, kickOff]: readonly [string | null, string | null, string]
  ): KnownMatch {
    const match = known(id, 'quarter_finals', [home, away], kickOff);
    return { ...match, number, homeOrigin, awayOrigin };
  }

  const first = inPlace('q1', [25, '1A', '2B'], [null, null, '2028-06-30T19:00:00Z']);
  const second = inPlace('q2', [26, '1C', '2D'], [null, null, '2028-07-01T19:00:00Z']);
  const matches = [first, second];

  it('finds a match by its number, whenever it is played', () => {
    const text = 'Quarter-finals\n2 July 18:00 Match 25: Spain - Scotland';

    expect(read(text, { matches })).toEqual([
      'q1: quarter_finals, 2028-07-02T16:00Z, Spain - Scotland',
    ]);
    expect(inTree(text, { matches })).toEqual(['q1: 25, Spain 1A - Scotland 2B']);
  });

  it('finds a match by its places, whichever is named first', () => {
    const text = 'Quarter-finals\n2 July 18:00 2D - 1C\n2 July 21:00 1A - 2B';

    expect(read(text, { matches })).toEqual([
      'q2: quarter_finals, 2028-07-02T16:00Z, ? - ?',
      'q1: quarter_finals, 2028-07-02T19:00Z, ? - ?',
    ]);
    expect(inTree(text, { matches })).toEqual(['q2: 26, 1C - 2D', 'q1: 25, 1A - 2B']);
  });

  it('adds a match with another number, though it starts at the same time', () => {
    const text = 'Quarter-finals\n30 June 21:00 Match 27: 1B - 2A';

    expect(inTree(text, { matches })).toEqual(['27, 1B - 2A']);
  });

  it('lets each place go with its team', () => {
    const half = [inPlace('q1', [25, '1A', '2B'], ['Spain', null, '2028-06-30T19:00:00Z'])];
    const heading = 'Quarter-finals\n30 June 21:00';

    expect(inTree(`${heading} Scotland - Spain`, { matches: half })).toEqual([
      'q1: 25, Scotland 2B - Spain 1A',
    ]);
    expect(inTree(`${heading} Scotland - 1A`, { matches: half })).toEqual([
      'q1: 25, Scotland 2B - Spain 1A',
    ]);
    expect(inTree(`${heading} 2B - Spain`, { matches: half })).toEqual([]);
  });

  it('puts a number and a place right', () => {
    const text = 'Quarter-finals\n30 June 21:00 Match 28: 1A - 2B\n1 July 21:00 Match 26: 1C - 2B';

    expect(inTree(text, { matches })).toEqual(['q1: 28, 1A - 2B', 'q2: 26, 1C - 2B']);
  });

  it('counts a match that stays as it is', () => {
    const text = 'Quarter-finals\n30 June 21:00 Match 25: 1A - 2B\n1 July 21:00 1C - 2D';

    expect(readMatches(text, 'Europe/Madrid', { ...season, matches })).toMatchObject({
      matches: [],
      unchanged: 2,
      problems: [],
    });
  });
});
