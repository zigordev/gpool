import type {
  Earned,
  MemberPick,
  PoolMatch,
  PoolMember,
  PoolRound,
  PoolRoundDetail,
} from '../src/lib/pools.ts';
import type { Score } from '../src/lib/results.ts';
import { firstMembers } from './pools.ts';
import { euro, league, portugal, spain } from './seasons.ts';

type OwnMatch = Omit<PoolMatch, 'asOf' | 'round' | 'picks'>;
type Team = NonNullable<OwnMatch['homeTeam']>;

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

type InTree = Pick<OwnMatch, 'number' | 'homeOrigin' | 'awayOrigin'>;
type Planned = Pick<OwnMatch, 'open' | 'pick'> &
  Partial<Pick<OwnMatch, 'result' | 'earned'> & InTree>;

function matchOf(
  last: string,
  kickOff: string,
  [homeTeam, awayTeam]: readonly [Team | null, Team | null],
  planned: Planned
): OwnMatch {
  return {
    id: id(last),
    number: null,
    kickOff,
    locksAt: kickOff,
    homeTeam,
    awayTeam,
    homeOrigin: null,
    awayOrigin: null,
    result: null,
    earned: null,
    ...planned,
  };
}

function picked(home: number, away: number): Planned['pick'] {
  return { home, away, updatedAt: '2028-06-13T20:00:00.000Z' };
}

function endedAt(home: number, away: number): OwnMatch['result'] {
  return {
    afterNinetyMinutes: { home, away },
    afterExtraTime: null,
    shootOut: null,
    bestPlayerId: null,
  };
}

function gained(rule: Earned['rule'], points: number): Earned {
  return { rule, points };
}

export const tonight = matchOf('d5', '2028-06-14T19:00:00.000Z', [known(spain), known(portugal)], {
  open: true,
  pick: picked(2, 1),
});

export const alsoTonight = matchOf('d6', '2028-06-14T19:00:00.000Z', [croatia, hungary], {
  open: true,
  pick: null,
});

function roundsOf(season: typeof euro, now: Readonly<Record<string, Partial<PoolRound>>>) {
  return season.stages.flatMap(({ kind: stage, rounds }) =>
    rounds.map(
      ({ id: roundId, kind, position, knownMatches }): PoolRound => ({
        id: roundId,
        kind,
        position,
        stage,
        current: false,
        due: false,
        nearest: false,
        knownMatches,
        openMatches: 0,
        missingPicks: 0,
        ...now[roundId],
      })
    )
  );
}

export const officeRounds = roundsOf(euro, {
  [id('11')]: { knownMatches: 4 },
  [id('12')]: {
    current: true,
    due: true,
    nearest: true,
    knownMatches: 6,
    openMatches: 4,
    missingPicks: 3,
  },
  [id('13')]: { knownMatches: 1, openMatches: 1, missingPicks: 1 },
});

export const roundsDueTogether = officeRounds.map((round) => ({
  ...round,
  due: round.openMatches > 0,
}));

export const lockedRounds = officeRounds.map((round) => ({
  ...round,
  current: false,
  due: false,
  openMatches: 0,
  missingPicks: 0,
}));

export const familyRounds = roundsOf(league, { [id('32')]: { nearest: true } });

const [firstMatchday, secondMatchday, thirdMatchday, quarterFinals] = officeRounds as [
  PoolRound,
  PoolRound,
  PoolRound,
  PoolRound,
];
const asOf = '2028-06-14T16:00:00.000Z';

const italy = teamOf('a7', 'Italy', 'Italia');
const albania = teamOf('a8', 'Albania');

export const played = matchOf('db', '2028-06-13T16:00:00.000Z', [known(spain), known(portugal)], {
  open: false,
  pick: picked(2, 1),
  result: endedAt(2, 1),
  earned: gained('exact_score', 10),
});

export const officeFirstRound: PoolRoundDetail = {
  ...firstMatchday,
  asOf,
  matches: [
    matchOf('dc', '2028-06-10T13:00:00.000Z', [croatia, hungary], {
      open: false,
      pick: picked(1, 1),
      result: endedAt(0, 0),
      earned: gained('outcome', 5),
    }),
    matchOf('dd', '2028-06-10T19:00:00.000Z', [italy, albania], {
      open: false,
      pick: picked(0, 1),
      result: endedAt(3, 0),
    }),
    matchOf('de', '2028-06-11T16:00:00.000Z', [hungary, italy], {
      open: false,
      pick: null,
      result: endedAt(1, 2),
    }),
    played,
  ],
};

export const started = matchOf('d4', '2028-06-14T13:00:00.000Z', [italy, albania], {
  open: false,
  pick: picked(2, 0),
});

export const waiting = matchOf(
  'd9',
  '2028-06-18T16:00:00.000Z',
  [teamOf('b8', 'Poland', 'Polonia'), null],
  { open: false, pick: null }
);

export const officeRound: PoolRoundDetail = {
  ...secondMatchday,
  asOf,
  matches: [
    started,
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
    waiting,
  ],
};

export const officeNextRound: PoolRoundDetail = {
  ...thirdMatchday,
  asOf,
  matches: [
    matchOf('da', '2029-01-02T19:00:00.000Z', [hungary, known(spain)], { open: true, pick: null }),
  ],
};

export function lockingAt(round: PoolRoundDetail, moment: string): PoolRoundDetail {
  const matches = round.matches.map((match) => {
    const locksAt = match.kickOff < moment ? match.kickOff : moment;
    return { ...match, locksAt, open: match.open && locksAt > round.asOf };
  });
  return { ...round, matches };
}

const [, familySecond] = familyRounds as [PoolRound, PoolRound];

export const officeEmptyRound: PoolRoundDetail = { ...quarterFinals, asOf, matches: [] };

export const familyRound: PoolRoundDetail = {
  ...familySecond,
  asOf,
  matches: [
    matchOf(
      'e3',
      '2028-06-11T10:00:00.000Z',
      [teamOf('a3', 'Athletic Club'), teamOf('a4', 'Real Unión')],
      {
        open: false,
        pick: picked(2, 0),
        result: endedAt(3, 1),
        earned: gained('goal_difference', 3),
      }
    ),
  ],
};

type Seen = readonly [pick: Score, earned?: Earned];

function seenByOthers(
  round: PoolRoundDetail,
  picks: readonly (Seen | undefined)[]
): PoolRoundDetail {
  const matches = round.matches.map((match, at) => {
    const [pick, earned = null] = picks[at] ?? [];
    return { ...match, pick: pick === undefined ? null : { ...pick, updatedAt: null }, earned };
  });
  return { ...round, matches };
}

export const bensFirstRound = seenByOthers(officeFirstRound, [
  [{ home: 2, away: 1 }],
  [{ home: 1, away: 0 }, gained('outcome', 5)],
  undefined,
  [{ home: 1, away: 0 }, gained('outcome', 5)],
]);

export const bensRound = seenByOthers(officeRound, [[{ home: 1, away: 0 }]]);

type PickOf = readonly [first: string, pick: Score | null, earned?: Earned];

function picksBy(all: readonly PickOf[]): MemberPick[] {
  return all.map(([first, pick, earned = null]) => {
    const { id, name, you } = firstMembers.find((member) =>
      member.name.startsWith(first)
    ) as PoolMember;
    return { id, name, you, pick, earned };
  });
}

function detailOf(
  { id: roundId, kind, position, stage }: PoolRound,
  match: OwnMatch,
  picks: PoolMatch['picks']
): PoolMatch {
  return { ...match, asOf, round: { id: roundId, kind, position, stage }, picks };
}

export const playedMatch = detailOf(
  firstMatchday,
  played,
  picksBy([
    ['Ada', { home: 2, away: 1 }, gained('exact_score', 10)],
    ['Cleo', { home: 2, away: 1 }, gained('exact_score', 10)],
    ['Ben', { home: 1, away: 0 }, gained('outcome', 5)],
    ['Dani', { home: 1, away: 1 }],
    ['Eva', { home: 0, away: 2 }],
    ['Fay', null],
  ])
);

export const startedMatch = detailOf(
  secondMatchday,
  started,
  picksBy([
    ['Ada', { home: 2, away: 0 }],
    ['Ben', { home: 1, away: 0 }],
    ['Cleo', { home: 2, away: 2 }],
    ['Dani', null],
    ['Eva', null],
    ['Fay', null],
  ])
);

export const openMatch = detailOf(secondMatchday, tonight, null);
export const missingMatch = detailOf(secondMatchday, alsoTonight, null);
export const waitingMatch = detailOf(secondMatchday, waiting, null);
