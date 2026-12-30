import { listQuery, pageSchema } from '@zigordev/api';
import * as z from 'zod';
import { poolChangeKinds, poolJoining, poolRoles } from '../../db/schema.ts';
import { ruleSetSchema, rulesChangeSchema } from '../rules/schemas.ts';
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
  adminCount: z.int().nonnegative().describe('How many of the members are admins'),
  inviteCode: z
    .string()
    .describe('Names the pool in its invite link, such as k7qp4dxm. Every member may pass it on'),
  joining: z
    .enum(poolJoining)
    .describe('Whether the invite link lets people in at once, or an admin does'),
  requestCount: z
    .int()
    .nonnegative()
    .nullable()
    .describe('How many people ask to join, for an admin of the pool only'),
  missingPicks: z
    .int()
    .nonnegative()
    .describe(
      'How many matches of the current round take a pick that the person who asks has not made yet'
    ),
  memberId: z
    .uuid()
    .describe('Names the person who asks in this pool, as in the list of its members'),
  role: z.enum(poolRoles).describe('What the person who asks is in this pool'),
  joinedAt: z.iso.datetime().describe('Since when the person who asks is in it'),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export type Pool = z.output<typeof poolSchema>;

export const poolMemberSchema = z.object({
  id: z.uuid().describe('Names the person in this pool only'),
  name: z.string(),
  you: z.boolean().describe('Whether this is the person who asks'),
  role: z.enum(poolRoles),
  joinedAt: z.iso.datetime(),
});

export type PoolMember = z.output<typeof poolMemberSchema>;

export const poolChangeSchema = z.object({
  id: z.uuid(),
  kind: z.enum(poolChangeKinds),
  by: z.string().nullable().describe('The name of who did it, or null once that account is gone'),
  about: z
    .string()
    .nullable()
    .describe('The name of the other person in it, or null without one and once it is gone'),
  rules: rulesChangeSchema
    .nullable()
    .describe('The rules before and after a change of them, or null for any other change'),
  createdAt: z.iso.datetime(),
});

export type PoolChange = z.output<typeof poolChangeSchema>;

export const poolParams = z.strictObject({ poolId: z.uuid() });

export type PoolParams = z.output<typeof poolParams>;

export const createPoolBody = z.strictObject({
  name: z.string().trim().min(1).max(50),
  seasonId: z.uuid().describe('One of the open seasons'),
  ruleSet: ruleSetSchema.shape.id
    .default('classic')
    .describe('The ready-made rule set whose copy the pool starts with'),
});

export type CreatePool = z.output<typeof createPoolBody>;

export const updatePoolBody = z.strictObject({ joining: poolSchema.shape.joining });

export type PoolChanges = z.output<typeof updatePoolBody>;

export const newInvitationSchema = z.object({ code: poolSchema.shape.inviteCode });

export type NewInvitation = z.output<typeof newInvitationSchema>;

export const languageHeaders = z.object({
  'accept-language': z
    .string()
    .optional()
    .describe('The language of the emails about pools that this person gets from now on'),
});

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
  filters: {
    kind: poolChangeSchema.shape.kind.optional().describe('Leaves out every other kind'),
  },
  sort: ['createdAt'],
  defaultSort: '-createdAt',
});

export const openSeasonsPage = pageSchema(openSeasonSchema);
export const poolsPage = pageSchema(poolSchema);
export const poolMembersPage = pageSchema(poolMemberSchema);
export const poolChangesPage = pageSchema(poolChangeSchema);
