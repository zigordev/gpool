import { type ApiPlugin, problemResponses } from '@zigordev/api';
import { userOf } from '@zigordev/auth/fastify';
import type { Database } from '@zigordev/events';
import { onlyMembers } from './membership.ts';
import { poolsRepository } from './repository.ts';
import {
  createPoolBody,
  listOpenSeasonsQuery,
  listPoolChangesQuery,
  listPoolMembersQuery,
  listPoolsQuery,
  mostPools,
  openSeasonsPage,
  poolChangesPage,
  poolMembersPage,
  poolParams,
  poolSchema,
  poolsPage,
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
    async (request) => service.members(request.query, request.params.poolId)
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
        body: createPoolBody,
        response: { 201: poolSchema, ...problemResponses(400, 401, 409) },
      },
    },
    async (request, reply) => {
      const pool = await service.create(request.body, userOf(request).id);
      request.log.info({ event: 'pool.created', poolId: pool.id, seasonId: pool.season.id });
      return reply.code(201).header('location', `/api/v1/pools/${pool.id}`).send(pool);
    }
  );

  await app.register(onePool, { prefix: '/pools/:poolId', db, service });
};
