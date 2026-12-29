import { type ApiPlugin, problemResponses } from '@zigordev/api';
import { userOf } from '@zigordev/auth/fastify';
import type { Database } from '@zigordev/events';
import * as z from 'zod';
import type { QueuePoolEmail } from '../invitations/mail.ts';
import { logLeaving } from '../pools/leaving.ts';
import { onlyMembers } from '../pools/membership.ts';
import { poolMemberSchema } from '../pools/schemas.ts';
import { membersRepository } from './repository.ts';
import { mostAdmins, poolMemberParams, updatePoolMemberBody } from './schemas.ts';
import { type MembersService, membersService } from './service.ts';

export interface MembersOptions {
  readonly db: Database;
  readonly queue: QueuePoolEmail;
}

interface OneMemberOptions {
  readonly db: Database;
  readonly service: MembersService;
}

const tags = ['pools'];
const forMembers =
  'Only a member reaches a pool: anyone else gets the 404 of a pool that is not there.';

const oneMember: ApiPlugin<OneMemberOptions> = async (app, { db, service }) => {
  app.addHook('preHandler', onlyMembers(db));

  app.get(
    '',
    {
      schema: {
        summary: 'Get one member of a pool',
        description: forMembers,
        tags,
        operationId: 'getPoolMember',
        params: poolMemberParams,
        response: { 200: poolMemberSchema, ...problemResponses(400, 401, 404) },
      },
    },
    async (request) => service.get(request.params, userOf(request).id)
  );

  app.patch(
    '',
    {
      schema: {
        summary: 'Make a member an admin, or an admin a member again',
        description: `Only an admin of the pool may do it, for somebody else or for themselves. A pool has ${mostAdmins} admins at most, and keeps at least one. ${forMembers}`,
        tags,
        operationId: 'updatePoolMember',
        params: poolMemberParams,
        body: updatePoolMemberBody,
        response: { 200: poolMemberSchema, ...problemResponses(400, 401, 403, 404, 409) },
      },
    },
    async (request) => {
      const { poolId, memberId } = request.params;
      const { role } = request.body;
      const member = await service.setRole({ poolId, memberId }, role, userOf(request).id);
      request.log.info({ event: 'pool.member_updated', poolId, memberId, role });
      return member;
    }
  );

  app.delete(
    '',
    {
      schema: {
        summary: 'Remove somebody from a pool, or leave it',
        description: `An admin removes anybody, and any member themselves, which is how a person leaves. When the only admin leaves, whoever has been in the pool longest becomes one. When the last member leaves, the pool goes, and everyone who asks to join gets an email that says no. ${forMembers}`,
        tags,
        operationId: 'removePoolMember',
        params: poolMemberParams,
        response: {
          204: z.null().describe('The person is not in the pool any more.'),
          ...problemResponses(400, 401, 403, 404),
        },
      },
    },
    async (request, reply) => {
      const { poolId, memberId } = request.params;
      const left = await service.remove({ poolId, memberId }, userOf(request).id);
      if (left === undefined) {
        request.log.info({ event: 'pool.member_removed', poolId, memberId });
      } else {
        logLeaving(request.log, left);
      }
      return reply.code(204).send(null);
    }
  );
};

export const members: ApiPlugin<MembersOptions> = async (app, { db, queue }) => {
  const service = membersService(membersRepository(db, queue));
  await app.register(oneMember, { prefix: '/pools/:poolId/members/:memberId', db, service });
};
