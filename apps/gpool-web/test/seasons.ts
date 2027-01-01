import type {
  Match,
  MatchDetail,
  MatchesReading,
  Player,
  RoundDetail,
  Season,
  SeasonDetail,
  Team,
  TeamDetail,
} from '../src/lib/seasons.ts';

function id(last: string): string {
  return `01938c2e-0000-7000-8000-0000000000${last}`;
}

const times = {
  createdAt: '2026-12-28T10:00:00.000Z',
  updatedAt: '2026-12-28T10:00:00.000Z',
};

export const spain: Team = {
  id: id('a1'),
  groupId: id('01'),
  names: { en: 'Spain', es: 'España' },
  playerCount: 3,
};

export const portugal: Team = {
  id: id('a2'),
  groupId: id('01'),
  names: { en: 'Portugal', es: 'Portugal' },
  playerCount: 0,
};

function inMatch({ playerCount: _playerCount, ...team }: Team): NonNullable<Match['homeTeam']> {
  return team;
}

const outsideTree = { number: null, homeOrigin: null, awayOrigin: null };

export const opener: Match = {
  id: id('d1'),
  roundId: id('11'),
  ...outsideTree,
  kickOff: '2026-06-12T19:00:00.000Z',
  homeTeam: inMatch(spain),
  awayTeam: inMatch(portugal),
  result: null,
  resultMissing: true,
};

export const semiFinal: Match = {
  id: id('d2'),
  roundId: id('22'),
  number: 29,
  kickOff: '2126-07-05T19:00:00.000Z',
  homeTeam: inMatch(spain),
  awayTeam: null,
  homeOrigin: 'W25',
  awayOrigin: 'W27',
  result: null,
  resultMissing: false,
};

export const final: Match = {
  id: id('d3'),
  roundId: id('24'),
  ...outsideTree,
  kickOff: '2026-07-12T18:00:00.000Z',
  homeTeam: inMatch(portugal),
  awayTeam: inMatch(spain),
  result: {
    afterNinetyMinutes: { home: 1, away: 1 },
    afterExtraTime: { home: 2, away: 2 },
    shootOut: { home: 3, away: 4 },
    bestPlayerId: id('b3'),
  },
  resultMissing: false,
};

const known = (matches: number) => ({ knownMatches: matches, missingResults: 0 });

export const euro: SeasonDetail = {
  id: id('e1'),
  name: '2028',
  competition: { id: id('c1'), names: { en: 'European Championship', es: 'Eurocopa' } },
  teamCount: 16,
  knownTeams: 2,
  matchCount: 32,
  missingResults: 1,
  matchesWithoutResult: [opener],
  bracket: {
    flaws: [
      { code: 'matches_missing', roundId: id('21'), match: null, origin: null },
      { code: 'matches_missing', roundId: id('22'), match: null, origin: null },
      { code: 'origin_unknown', roundId: id('22'), match: semiFinal, origin: 'W27' },
      { code: 'matches_missing', roundId: id('23'), match: null, origin: null },
      { code: 'origin_missing', roundId: id('24'), match: final, origin: null },
    ],
  },
  ...times,
  stages: [
    {
      id: id('51'),
      kind: 'table',
      groups: ['A', 'B', 'C', 'D'].map((name, index) => ({
        id: id(`0${index + 1}`),
        name,
        teamCount: 4,
      })),
      rounds: [1, 2, 3].map((position) => ({
        id: id(`1${position}`),
        kind: 'matchday',
        position,
        matchCount: 8,
        knownMatches: position === 1 ? 1 : 0,
        missingResults: position === 1 ? 1 : 0,
      })),
    },
    {
      id: id('52'),
      kind: 'knockout',
      groups: [],
      rounds: [
        { id: id('21'), kind: 'quarter_finals', position: 1, matchCount: 4, ...known(0) },
        { id: id('22'), kind: 'semi_finals', position: 2, matchCount: 2, ...known(1) },
        { id: id('23'), kind: 'third_place', position: 3, matchCount: 1, ...known(0) },
        { id: id('24'), kind: 'final', position: 4, matchCount: 1, ...known(1) },
      ],
    },
  ],
  teams: [spain, portugal],
};

export const league: SeasonDetail = {
  id: id('e2'),
  name: '2028-29',
  competition: { id: id('c2'), names: { en: 'First Division', es: 'Primera División' } },
  teamCount: 2,
  knownTeams: 2,
  matchCount: 2,
  missingResults: 0,
  matchesWithoutResult: [],
  bracket: null,
  ...times,
  stages: [
    {
      id: id('53'),
      kind: 'table',
      groups: [{ id: id('05'), name: null, teamCount: 2 }],
      rounds: [1, 2].map((position) => ({
        id: id(`3${position}`),
        kind: 'matchday',
        position,
        matchCount: 1,
        ...known(1),
      })),
    },
  ],
  teams: [
    {
      id: id('a3'),
      groupId: id('05'),
      names: { en: 'Athletic Club', es: 'Athletic Club' },
      playerCount: 1,
    },
    {
      id: id('a4'),
      groupId: null,
      names: { en: 'Real Unión', es: 'Real Unión' },
      playerCount: 0,
    },
  ],
};

export function listed(season: SeasonDetail): Season {
  const {
    stages: _stages,
    teams: _teams,
    matchesWithoutResult: _waiting,
    bracket: _bracket,
    ...rest
  } = season;
  return rest;
}

export const matchday: RoundDetail = {
  id: opener.roundId,
  kind: 'matchday',
  position: 1,
  seasonId: euro.id,
  stage: 'table',
  matchCount: 8,
  matches: [opener],
};

export const finals: RoundDetail = {
  id: final.roundId,
  kind: 'final',
  position: 4,
  seasonId: euro.id,
  stage: 'knockout',
  matchCount: 1,
  matches: [final],
};

function detailOf(match: Match, { kind, position, stage }: Omit<RoundDetail, 'matches'>) {
  return {
    ...match,
    seasonId: euro.id,
    stage,
    round: { id: match.roundId, kind, position },
    pickCount: 0,
    winnerPickCount: 0,
  } satisfies MatchDetail;
}

export const openerDetail: MatchDetail = detailOf(opener, matchday);
export const semiFinalDetail: MatchDetail = detailOf(semiFinal, {
  ...finals,
  kind: 'semi_finals',
  position: 2,
});
export const finalDetail: MatchDetail = detailOf(final, finals);

export const matchesReading: MatchesReading = {
  matches: [
    {
      matchId: null,
      roundId: opener.roundId,
      ...outsideTree,
      kickOff: '2028-06-10T16:00:00.000Z',
      homeTeamId: portugal.id,
      awayTeamId: spain.id,
    },
    {
      matchId: semiFinal.id,
      roundId: semiFinal.roundId,
      number: 29,
      kickOff: '2028-07-05T19:00:00.000Z',
      homeTeamId: spain.id,
      awayTeamId: null,
      homeOrigin: 'W25',
      awayOrigin: 'W27',
    },
  ],
  unchanged: 3,
  timeZoneUsed: true,
  problems: [],
};

export const simon: Player = {
  id: id('b1'),
  name: 'Unai Simón',
  position: 'goalkeeper',
  shirtNumber: 23,
};

export const raya: Player = {
  id: id('b2'),
  name: 'David Raya',
  position: 'goalkeeper',
  shirtNumber: null,
};

export const pedri: Player = {
  id: id('b3'),
  name: 'Pedri',
  position: 'midfielder',
  shirtNumber: 20,
};

export const ronaldo: Player = {
  id: id('b4'),
  name: 'Cristiano Ronaldo',
  position: 'forward',
  shirtNumber: 7,
};

export const squadOfSpain: TeamDetail = {
  id: spain.id,
  groupId: spain.groupId,
  names: spain.names,
  seasonId: euro.id,
  players: [pedri, simon, raya],
};

export const squadOfPortugal: TeamDetail = {
  id: portugal.id,
  groupId: portugal.groupId,
  names: portugal.names,
  seasonId: euro.id,
  players: [ronaldo],
};
