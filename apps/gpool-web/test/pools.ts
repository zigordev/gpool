import type {
  BracketPoints,
  Invitation,
  OpenSeason,
  Pool,
  PoolChange,
  PoolMember,
  PoolRequest,
  RuleSet,
  Rules,
  Standing,
  Standings,
} from '../src/lib/pools.ts';
import type { Season } from '../src/lib/seasons.ts';
import { euro, league } from './seasons.ts';

function id(last: string): string {
  return `01938c2e-0000-7000-8000-0000000000${last}`;
}

const made = '2026-12-28T21:00:00.000Z';
const times = { joinedAt: made, createdAt: made, updatedAt: made };

function seasonOf(season: Pick<Season, 'id' | 'name' | 'competition'>): Pool['season'] {
  return { id: season.id, name: season.name, competition: season.competition };
}

export const office: Pool = {
  id: id('f1'),
  shortId: 'k7qp4dxm',
  name: 'Office pool',
  season: seasonOf(euro),
  memberCount: 8,
  inviteCode: 'H3KM7QPA',
  joining: 'after_approval',
  memberLimit: 20,
  games: ['match_scores', 'bracket'],
  picksLock: { at: 'kick_off' },
  requestCount: 2,
  missingPicks: 3,
  adminCount: 1,
  memberId: id('90'),
  role: 'admin',
  note: {
    text: 'Spain – Italy tonight at 21:00.\nPicks lock at kick-off. Good luck to all of you.',
    by: 'Ada Lovelace',
    pinnedAt: made,
  },
  ...times,
};

export const family: Pool = {
  id: id('f2'),
  shortId: 'm3t8wz2c',
  name: 'La familia del domingo',
  season: seasonOf(league),
  memberCount: 1,
  inviteCode: 'W8DRT2XN',
  joining: 'at_once',
  memberLimit: 200,
  games: ['match_scores'],
  picksLock: { at: 'kick_off' },
  requestCount: null,
  missingPicks: 0,
  adminCount: 1,
  memberId: id('a0'),
  role: 'member',
  note: null,
  ...times,
};

export const openSeasons: readonly OpenSeason[] = [office, family].map(({ season, games }) => ({
  ...season,
  games,
  createdAt: made,
  updatedAt: made,
}));

function matchScores(exactScore: number, goalDifference: number, outcome: number): Rules {
  return { matchScores: { exactScore, goalDifference, outcome } };
}

export const bracketPoints: BracketPoints = {
  roundOf32: { exactMatch: 2, rightRound: 1 },
  roundOf16: { exactMatch: 4, rightRound: 2 },
  quarterFinals: { exactMatch: 6, rightRound: 3 },
  semiFinals: { exactMatch: 8, rightRound: 4 },
  final: 10,
  champion: 15,
  thirdPlace: 5,
};

export const classic: Rules = { ...matchScores(10, 0, 5), bracket: bracketPoints };
export const simple = matchScores(3, 0, 1);
export const fourThreeTwo = matchScores(4, 3, 2);

export const ruleSets: readonly RuleSet[] = [
  { id: 'classic', rules: classic },
  { id: 'simple', rules: simple },
  { id: 'four_three_two', rules: fourThreeTwo },
];

export const firstMembers: readonly PoolMember[] = [
  'Ada Lovelace',
  'Ben Carter',
  'Cleo Duarte',
  'Dani Etxeberria',
  'Eva Sanz',
  'Fay Oduya',
].map((name, index) => ({
  id: id(`9${index}`),
  name,
  you: index === 0,
  role: index === 0 ? 'admin' : 'member',
  joinedAt: made,
}));

type Count = readonly [position: number, exactScore: number, outcome: number, bracket?: number];

function standingsBy(counts: Readonly<Record<string, Count>>): Standing[] {
  return Object.entries(counts).map(([first, [position, exactScore, outcome, tree = 0]]) => {
    const { id, name, you } = firstMembers.find((member) =>
      member.name.startsWith(first)
    ) as PoolMember;
    const points = 10 * exactScore + 5 * outcome;
    const matchScores = { points, exactScore, goalDifference: 0, outcome };
    const bracket = { points: tree };
    return { id, name, you, position, points: points + tree, matchScores, bracket };
  });
}

const movements: Readonly<Record<string, number>> = { 'Ben Carter': 1, 'Eva Sanz': -1 };

export const officeStandings: Standings = {
  members: standingsBy({
    Cleo: [1, 3, 5],
    Ada: [2, 3, 3],
    Ben: [3, 1, 4],
    Dani: [3, 1, 4],
    Eva: [5, 0, 2],
    Fay: [6, 0, 0],
  }).map((member) => ({ ...member, movement: movements[member.name] ?? 0 })),
  latestRound: {
    id: id('12'),
    kind: 'matchday',
    position: 2,
    members: standingsBy({
      Ben: [1, 1, 2],
      Ada: [2, 1, 1],
      Cleo: [3, 0, 1],
      Dani: [3, 0, 1],
      Eva: [5, 0, 0],
      Fay: [5, 0, 0],
    }),
  },
};

export const knockoutStandings: Standings = {
  members: standingsBy({
    Ada: [1, 4, 5, 34],
    Cleo: [2, 4, 7, 14],
    Ben: [3, 1, 6, 31],
    Dani: [4, 2, 4, 26],
    Eva: [5, 1, 3, 9],
    Fay: [6, 0, 1, 0],
  }).map((member) => ({ ...member, movement: movements[member.name] ?? 0 })),
  latestRound: {
    id: id('22'),
    kind: 'semi_finals',
    position: 2,
    members: standingsBy({
      Ben: [1, 0, 2, 20],
      Ada: [2, 1, 0, 12],
      Dani: [3, 1, 0, 8],
      Cleo: [4, 0, 1, 4],
      Eva: [5, 0, 1, 0],
      Fay: [6, 0, 0, 0],
    }),
  },
};

export const noStandings: Standings = {
  members: standingsBy({ Ada: [1, 0, 0] }).map((member) => ({ ...member, movement: null })),
  latestRound: null,
};

export const officeMade: PoolChange = {
  id: id('81'),
  kind: 'pool_made',
  by: 'Ada Lovelace',
  about: null,
  rules: null,
  name: null,
  memberLimit: null,
  picksLock: null,
  createdAt: made,
};

export const officeChanged: PoolChange = {
  ...officeMade,
  id: id('82'),
  kind: 'rules_changed',
  rules: { before: fourThreeTwo, after: classic },
  createdAt: '2026-12-29T09:30:00.000Z',
};

export const askers: readonly PoolRequest[] = ['Gil Navarro', 'Hana Ito'].map((name, index) => ({
  id: id(`7${index}`),
  name,
  createdAt: made,
}));

export const toOffice: Invitation = {
  name: office.name,
  season: office.season,
  memberCount: office.memberCount,
  joining: office.joining,
  rules: classic,
  admins: ['Ada Lovelace'],
  full: false,
  standing: 'new',
  shortId: null,
};

export const toFamily: Invitation = {
  ...toOffice,
  name: family.name,
  season: family.season,
  memberCount: family.memberCount,
  joining: family.joining,
  rules: fourThreeTwo,
  admins: ['Cleo Duarte', 'Dani Etxeberria'],
};
