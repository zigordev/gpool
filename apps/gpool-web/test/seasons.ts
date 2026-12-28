import type { Player, Season, SeasonDetail, Team, TeamDetail } from '../src/lib/seasons.ts';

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

export const euro: SeasonDetail = {
  id: id('e1'),
  name: '2028',
  competition: { id: id('c1'), names: { en: 'European Championship', es: 'Eurocopa' } },
  teamCount: 16,
  knownTeams: 2,
  matchCount: 32,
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
      })),
    },
    {
      id: id('52'),
      kind: 'knockout',
      groups: [],
      rounds: [
        { id: id('21'), kind: 'quarter_finals', position: 1, matchCount: 4 },
        { id: id('22'), kind: 'semi_finals', position: 2, matchCount: 2 },
        { id: id('23'), kind: 'third_place', position: 3, matchCount: 1 },
        { id: id('24'), kind: 'final', position: 4, matchCount: 1 },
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

export function listed({ stages: _stages, teams: _teams, ...season }: SeasonDetail): Season {
  return season;
}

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

export const squadOfSpain: TeamDetail = {
  id: spain.id,
  groupId: spain.groupId,
  names: spain.names,
  seasonId: euro.id,
  players: [pedri, simon, raya],
};
