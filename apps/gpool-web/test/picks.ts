import type { PickedMatch, PoolRound, PoolRoundDetail } from '../src/lib/pools.ts';
import { euro, league, portugal, spain } from './seasons.ts';

type Team = NonNullable<PickedMatch['homeTeam']>;

function id(last: string): string {
  return `01938c2e-0000-7000-8000-0000000000${last}`;
}

function teamOf(last: string, en: string, es = en): Team {
  return { id: id(last), groupId: id('02'), names: { en, es } };
}

function known({ id: teamId, groupId, names }: Team): Team {
  return { id: teamId, groupId, names };
}

export const croatia = teamOf('a5', 'Croatia', 'Croacia');
export const hungary = teamOf('a6', 'Hungary', 'Hungría');

type Planned = Pick<PickedMatch, 'open' | 'pick'>;

function matchOf(
  last: string,
  kickOff: string,
  [homeTeam, awayTeam]: readonly [Team | null, Team | null],
  { open, pick }: Planned
): PickedMatch {
  return { id: id(last), kickOff, locksAt: kickOff, homeTeam, awayTeam, open, pick };
}

function picked(home: number, away: number): Planned['pick'] {
  return { home, away, updatedAt: '2028-06-13T20:00:00.000Z' };
}

export const tonight = matchOf('d5', '2028-06-14T19:00:00.000Z', [known(spain), known(portugal)], {
  open: true,
  pick: picked(2, 1),
});

export const alsoTonight = matchOf('d6', '2028-06-14T19:00:00.000Z', [croatia, hungary], {
  open: true,
  pick: null,
});

function roundsOf(season: typeof euro, open: Readonly<Record<string, Partial<PoolRound>>>) {
  return season.stages.flatMap(({ kind: stage, rounds }) =>
    rounds.map(
      ({ id: roundId, kind, position }): PoolRound => ({
        id: roundId,
        kind,
        position,
        stage,
        current: false,
        openMatches: 0,
        missingPicks: 0,
        ...open[roundId],
      })
    )
  );
}

export const officeRounds = roundsOf(euro, {
  [id('12')]: { current: true, openMatches: 4, missingPicks: 3 },
  [id('13')]: { openMatches: 1, missingPicks: 1 },
});

export const familyRounds = roundsOf(league, {});

const [, secondMatchday, thirdMatchday] = officeRounds as [PoolRound, PoolRound, PoolRound];
const asOf = '2028-06-14T16:00:00.000Z';

export const officeRound: PoolRoundDetail = {
  ...secondMatchday,
  asOf,
  matches: [
    matchOf(
      'd4',
      '2028-06-14T13:00:00.000Z',
      [teamOf('a7', 'Italy', 'Italia'), teamOf('a8', 'Albania')],
      { open: false, pick: picked(2, 0) }
    ),
    tonight,
    alsoTonight,
    matchOf(
      'd7',
      '2028-06-15T19:00:00.000Z',
      [
        teamOf('a9', 'Germany', 'Alemania'),
        teamOf('b5', 'Bosnia and Herzegovina', 'Bosnia y Herzegovina'),
      ],
      { open: true, pick: null }
    ),
    matchOf(
      'd8',
      '2028-06-17T16:00:00.000Z',
      [teamOf('b6', 'Denmark', 'Dinamarca'), teamOf('b7', 'Scotland', 'Escocia')],
      { open: true, pick: null }
    ),
    matchOf('d9', '2028-06-18T16:00:00.000Z', [teamOf('b8', 'Poland', 'Polonia'), null], {
      open: false,
      pick: null,
    }),
  ],
};

export const officeNextRound: PoolRoundDetail = {
  ...thirdMatchday,
  asOf,
  matches: [
    matchOf('da', '2029-01-02T19:00:00.000Z', [hungary, known(spain)], { open: true, pick: null }),
  ],
};
