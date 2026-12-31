import { type ApiPlugin, problemResponses } from '@zigordev/api';
import { userOf } from '@zigordev/auth/fastify';
import type { Database } from '@zigordev/events';
import { languageIn } from '../../plugins/emails.ts';
import { onlyAdmins, onlyMembers } from './membership.ts';
import { poolsRepository } from './repository.ts';
import {
  createPoolBody,
  languageHeaders,
  listOpenSeasonsQuery,
  listPoolChangesQuery,
  listPoolMembersQuery,
  listPoolsQuery,
  mostPools,
  newInvitationSchema,
  openSeasonsPage,
  poolChangesPage,
  poolMembersPage,
  poolParams,
  poolSchema,
  poolsPage,
  updatePoolBody,
} from './schemas.ts';
import { type PoolsService, poolsService } from './service.ts';

export interface PoolsOptions {
  readonly db: Database;
}

interface OnePoolOptions extends PoolsOptions {
  readonly service: PoolsService;
}

const tags = ['pools'];
const forMembers =
  'Only a member reaches a pool: anyone else gets the 404 of a pool that is not there.';
const forAdmins = `Only an admin of the pool may do it. ${forMembers}`;

const onePool: ApiPlugin<OnePoolOptions> = async (app, { db, service }) => {
  app.addHook('preHandler', onlyMembers(db));

  app.get(
    '',
    {
      schema: {
        summary: 'Get one pool',
        description: forMembers,
        tags,
        operationId: 'getPool',
        params: poolParams,
        response: { 200: poolSchema, ...problemResponses(400, 401, 404) },
      },
    },
    async (request) => service.get(request.params.poolId, userOf(request).id)
  );

  app.get(
    '/members',
    {
      schema: {
        summary: 'List the members of a pool',
        description: `Everyone in the pool, whoever came first at the top. ${forMembers}`,
        tags,
        operationId: 'listPoolMembers',
        params: poolParams,
        querystring: listPoolMembersQuery,
        response: { 200: poolMembersPage, ...problemResponses(400, 401, 404) },
      },
    },
    async (request) => service.members(request.query, request.params.poolId, userOf(request).id)
  );

  app.get(
    '/changes',
    {
      schema: {
        summary: 'List what happened in a pool',
        description: `Every change to the pool, the newest first. Only the app writes this list. ${forMembers}`,
        tags,
        operationId: 'listPoolChanges',
        params: poolParams,
        querystring: listPoolChangesQuery,
        response: { 200: poolChangesPage, ...problemResponses(400, 401, 404) },
      },
    },
    async (request) => service.changes(request.query, request.params.poolId)
  );

  app.patch(
    '',
    {
      preHandler: onlyAdmins(db),
      schema: {
        summary: 'Change the settings of a pool',
        description: `Its name, how people join it, how many it takes, when picks lock, and the note that every member reads on its page. A field that is left out stays as it is. Open requests stay open until an admin decides, and count for the limit, which never goes below the people who are there. A change of when picks lock counts from the next round on: a round that has started keeps the rule it started with, and so does one in which a pick already shows. ${forAdmins}`,
        tags,
        operationId: 'updatePool',
        params: poolParams,
        body: updatePoolBody,
        response: { 200: poolSchema, ...problemResponses(400, 401, 403, 404, 409) },
      },
    },
    async (request) => {
      const { poolId } = request.params;
      const { pool, changes } = await service.update(poolId, request.body, userOf(request).id);
      if (changes.length > 0) {
        request.log.info({ event: 'pool.updated', poolId, changes });
      }
      return pool;
    }
  );

  app.post(
    '/invitations',
    {
      preHandler: onlyAdmins(db),
      schema: {
        summary: 'Make a new invite link for a pool',
        description: `The link of before stops working. Open requests stay. ${forAdmins}`,
        tags,
        operationId: 'replaceInvitation',
        params: poolParams,
        response: { 201: newInvitationSchema, ...problemResponses(400, 401, 403, 404) },
      },
    },
    async (request, reply) => {
      const { poolId } = request.params;
      const invitation = await service.replaceInvitation(poolId, userOf(request).id);
      request.log.info({ event: 'pool.invitation_replaced', poolId });
      return reply
        .code(201)
        .header('location', `/api/v1/invitations?code=${invitation.code}`)
        .send(invitation);
    }
  );
};

export const pools: ApiPlugin<PoolsOptions> = async (app, { db }) => {
  const service = poolsService(poolsRepository(db));

  app.get(
    '/open-seasons',
    {
      schema: {
        summary: 'List the seasons a new pool can follow',
        description: 'Every season with a match still to play, the newest first.',
        tags,
        operationId: 'listOpenSeasons',
        querystring: listOpenSeasonsQuery,
        response: { 200: openSeasonsPage, ...problemResponses(400, 401) },
      },
    },
    async (request) => service.openSeasons(request.query)
  );

  app.get(
    '/pools',
    {
      schema: {
        summary: 'List your pools',
        description: 'The pools of the person who is signed in, the last one they joined first.',
        tags,
        operationId: 'listPools',
        querystring: listPoolsQuery,
        response: { 200: poolsPage, ...problemResponses(400, 401) },
      },
    },
    async (request) => service.list(request.query, userOf(request).id)
  );

  app.post(
    '/pools',
    {
      schema: {
        summary: 'Make a pool',
        description: `The person who makes it is its first admin. One person can be in ${mostPools} pools at most.`,
        tags,
        operationId: 'createPool',
        headers: languageHeaders,
        body: createPoolBody,
        response: { 201: poolSchema, ...problemResponses(400, 401, 409) },
      },
    },
    async (request, reply) => {
      const language = languageIn(request.headers['accept-language']);
      const pool = await service.create(request.body, userOf(request).id, language);
      request.log.info({
        event: 'pool.created',
        poolId: pool.id,
        seasonId: pool.season.id,
        ruleSet: request.body.ruleSet,
      });
      return reply.code(201).header('location', `/api/v1/pools/${pool.id}`).send(pool);
    }
  );

  await app.register(onePool, { prefix: '/pools/:poolId', db, service });
};
