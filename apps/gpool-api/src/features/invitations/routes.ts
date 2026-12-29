import { type ApiPlugin, limitEachCaller, problemResponses } from '@zigordev/api';
import { userOf } from '@zigordev/auth/fastify';
import type { Database } from '@zigordev/events';
import type { FastifyBaseLogger, FastifyRequest } from 'fastify';
import * as z from 'zod';
import { languageIn } from '../../plugins/emails.ts';
import { onlyAdmins } from '../pools/membership.ts';
import { languageHeaders, mostPools, poolMemberSchema, poolParams } from '../pools/schemas.ts';
import type { QueuedEmail, QueuePoolEmail } from './mail.ts';
import { invitationsRepository } from './repository.ts';
import {
  acceptInvitationBody,
  invitationSchema,
  invitationsPage,
  letInBody,
  listInvitationsQuery,
  listPoolRequestsQuery,
  mostPeople,
  poolRequestParams,
  poolRequestsPage,
} from './schemas.ts';
import { type InvitationsService, invitationsService } from './service.ts';

export interface InvitationsOptions {
  readonly db: Database;
  readonly queue: QueuePoolEmail;
  readonly personOf: (request: FastifyRequest) => Promise<string | undefined>;
}

interface RequestsOptions {
  readonly db: Database;
  readonly service: InvitationsService;
}

const forAdmins =
  'Only an admin reaches it: another member gets a 403, and anyone else the 404 of a pool that is not there.';

const lookups = { max: 300, windowMs: 60_000 };
const acceptances = { max: 30, windowMs: 600_000 };

function logEmails(log: FastifyBaseLogger, emails: readonly QueuedEmail[]): void {
  for (const { requestId, template } of emails) {
    log.info({ event: 'email.requested', requestId, template });
  }
}

const requests: ApiPlugin<RequestsOptions> = async (app, { db, service }) => {
  const tags = ['pools'];

  app.addHook('preHandler', onlyAdmins(db));

  app.get(
    '/requests',
    {
      schema: {
        summary: 'List who asks to join a pool',
        description: `The open requests, whoever has waited longest at the top. ${forAdmins}`,
        tags,
        operationId: 'listPoolRequests',
        params: poolParams,
        querystring: listPoolRequestsQuery,
        response: { 200: poolRequestsPage, ...problemResponses(400, 401, 403, 404) },
      },
    },
    async (request) => service.requests(request.query, request.params.poolId)
  );

  app.post(
    '/members',
    {
      schema: {
        summary: 'Let somebody in who asks to join',
        description: `The person joins, and gets an email. ${forAdmins}`,
        tags,
        operationId: 'letInPoolMember',
        params: poolParams,
        body: letInBody,
        response: { 201: poolMemberSchema, ...problemResponses(400, 401, 403, 404) },
      },
    },
    async (request, reply) => {
      const { poolId } = request.params;
      const { member, email } = await service.letIn(
        poolId,
        request.body.requestId,
        userOf(request)
      );
      request.log.info({ event: 'pool.member_let_in', poolId, memberId: member.id });
      logEmails(request.log, [email]);
      return reply
        .code(201)
        .header('location', `/api/v1/pools/${poolId}/members/${member.id}`)
        .send(member);
    }
  );

  app.delete(
    '/requests/:requestId',
    {
      schema: {
        summary: 'Decline somebody who asks to join',
        description: `The request goes, and the person gets an email that says so, without the name of an admin. ${forAdmins}`,
        tags,
        operationId: 'declinePoolRequest',
        params: poolRequestParams,
        response: {
          204: z.null().describe('The request is gone.'),
          ...problemResponses(400, 401, 403, 404),
        },
      },
    },
    async (request, reply) => {
      const { poolId, requestId } = request.params;
      logEmails(request.log, [await service.decline(poolId, requestId)]);
      request.log.info({ event: 'pool.request_declined', poolId, poolRequestId: requestId });
      return reply.code(204).send(null);
    }
  );
};

export const invitations: ApiPlugin<InvitationsOptions> = async (app, options) => {
  const { db, queue, personOf } = options;
  const service = invitationsService(invitationsRepository(db, queue));
  const tags = ['invitations'];

  app.get(
    '/invitations',
    {
      config: { public: true },
      preHandler: limitEachCaller(app, lookups),
      schema: {
        summary: 'Read what an invite link shows',
        description:
          'The pool behind the code: its name, its competition, how many people are in it and who runs it. The list is empty when no pool has the code. It needs no session, so that somebody without an account can read it. With one, it also says whether the person is in the pool. The code is never part of a path, because traces keep paths.',
        tags,
        operationId: 'listInvitations',
        querystring: listInvitationsQuery,
        response: { 200: invitationsPage, ...problemResponses(400, 429) },
      },
    },
    async (request) => service.withCode(request.query.code, await personOf(request))
  );

  app.post(
    '/invitations/acceptances',
    {
      preHandler: limitEachCaller(app, acceptances),
      schema: {
        summary: 'Join a pool, or ask to join it',
        description: `The person joins at once, or an admin of the pool gets an email and decides, as the pool chose. Sent again, it changes nothing. A pool takes ${mostPeople} people and a person ${mostPools} pools at most, and open requests count in both.`,
        tags,
        operationId: 'acceptInvitation',
        headers: languageHeaders,
        body: acceptInvitationBody,
        response: { 200: invitationSchema, ...problemResponses(400, 401, 404, 409, 429) },
      },
    },
    async (request) => {
      const { invitation, acceptance } = await service.accept(
        request.body.code,
        userOf(request),
        languageIn(request.headers['accept-language'])
      );
      const { poolId, standing, news, emails } = acceptance;
      if (news) {
        const event = standing === 'member' ? 'pool.member_joined' : 'pool.join_requested';
        request.log.info({ event, poolId });
      }
      logEmails(request.log, emails);
      return invitation;
    }
  );

  await app.register(requests, { prefix: '/pools/:poolId', db, service });
};
