import { listQuery, pageSchema } from '@zigordev/api';
import * as z from 'zod';
import { poolChangeKinds, poolRoles } from '../../db/schema.ts';
import { seasonSchema } from '../seasons/schemas.ts';

export const mostPools = 50;

export const openSeasonSchema = seasonSchema.pick({
  id: true,
  name: true,
  competition: true,
  createdAt: true,
  updatedAt: true,
});

export type OpenSeason = z.output<typeof openSeasonSchema>;

export const poolSchema = z.object({
  id: z.uuid(),
  shortId: z.string().describe('Names the pool in the address of its pages, such as k7qp4dxm'),
  name: z.string(),
  season: seasonSchema.pick({ id: true, name: true, competition: true }),
  memberCount: z.int().positive(),
  role: z.enum(poolRoles).describe('What the person who asks is in this pool'),
  joinedAt: z.iso.datetime().describe('Since when the person who asks is in it'),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export type Pool = z.output<typeof poolSchema>;

export const poolMemberSchema = z.object({
  id: z.uuid().describe('Names the person in this pool only'),
  name: z.string(),
  role: z.enum(poolRoles),
  joinedAt: z.iso.datetime(),
});

export type PoolMember = z.output<typeof poolMemberSchema>;

export const poolChangeSchema = z.object({
  id: z.uuid(),
  kind: z.enum(poolChangeKinds),
  by: z.string().nullable().describe('The name of who did it, or null once that account is gone'),
  createdAt: z.iso.datetime(),
});

export type PoolChange = z.output<typeof poolChangeSchema>;

export const poolParams = z.strictObject({ poolId: z.uuid() });

export type PoolParams = z.output<typeof poolParams>;

export const createPoolBody = z.strictObject({
  name: z.string().trim().min(1).max(50),
  seasonId: z.uuid().describe('One of the open seasons'),
});

export type CreatePool = z.output<typeof createPoolBody>;

export const listOpenSeasonsQuery = listQuery({
  filters: {},
  sort: ['createdAt'],
  defaultSort: '-createdAt',
});

export const listPoolsQuery = listQuery({
  filters: {},
  sort: ['joinedAt'],
  defaultSort: '-joinedAt',
});

export const listPoolMembersQuery = listQuery({
  filters: {},
  sort: ['joinedAt'],
  defaultSort: 'joinedAt',
});

export const listPoolChangesQuery = listQuery({
  filters: {},
  sort: ['createdAt'],
  defaultSort: '-createdAt',
});

export const openSeasonsPage = pageSchema(openSeasonSchema);
export const poolsPage = pageSchema(poolSchema);
export const poolMembersPage = pageSchema(poolMemberSchema);
export const poolChangesPage = pageSchema(poolChangeSchema);
