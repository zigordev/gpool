import { listQuery, pageSchema } from '@zigordev/api';
import * as z from 'zod';
import { poolParams, poolSchema } from '../pools/schemas.ts';
import { rulesSchema } from '../rules/schemas.ts';

export const mostPeople = 200;

export const invitationSchema = z.object({
  ...poolSchema.pick({ name: true, season: true, memberCount: true, joining: true }).shape,
  rules: rulesSchema,
  admins: z.array(z.string()).describe('The names of the admins who came first, three at most'),
  full: z.boolean().describe('Whether the pool has no room for the person who asks'),
  standing: z
    .enum(['new', 'asked', 'member'])
    .describe('What the person who asks is to this pool. Without a session it is always new'),
  shortId: z
    .string()
    .nullable()
    .describe('Names the pool in the address of its pages, for a member only'),
});

export type Invitation = z.output<typeof invitationSchema>;

export const poolRequestSchema = z.object({
  id: z.uuid(),
  name: z.string().describe('The name of the person who asks'),
  createdAt: z.iso.datetime(),
});

export type PoolRequest = z.output<typeof poolRequestSchema>;

const typedCode = z
  .string()
  .min(1)
  .max(40)
  .describe('The code of an invite link. Capital letters, dashes and spaces make no difference');

export const listInvitationsQuery = z.strictObject({ code: typedCode });

export const acceptInvitationBody = z.strictObject({ code: typedCode });

export const poolRequestParams = z.strictObject({ ...poolParams.shape, requestId: z.uuid() });

export const letInBody = z.strictObject({
  requestId: z.uuid().describe('One of the open requests of this pool'),
});

export const listPoolRequestsQuery = listQuery({
  filters: {},
  sort: ['createdAt'],
  defaultSort: 'createdAt',
});

export const poolRequestsPage = pageSchema(poolRequestSchema);
export const invitationsPage = pageSchema(invitationSchema);
