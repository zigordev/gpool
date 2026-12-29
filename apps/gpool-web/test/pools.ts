import type {
  Invitation,
  OpenSeason,
  Pool,
  PoolChange,
  PoolMember,
  PoolRequest,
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
  requestCount: 2,
  adminCount: 1,
  memberId: id('90'),
  role: 'admin',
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
  requestCount: null,
  adminCount: 1,
  memberId: id('a0'),
  role: 'member',
  ...times,
};

export const openSeasons: readonly OpenSeason[] = [euro, league].map((season) => ({
  ...seasonOf(season),
  createdAt: season.createdAt,
  updatedAt: season.updatedAt,
}));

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

export const officeMade: PoolChange = {
  id: id('81'),
  kind: 'pool_made',
  by: 'Ada Lovelace',
  about: null,
  createdAt: made,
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
  admins: ['Cleo Duarte', 'Dani Etxeberria'],
};
