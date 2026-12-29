import { type ApiPlugin, problemResponses } from '@zigordev/api';
import { userOf } from '@zigordev/auth/fastify';
import type { Database } from '@zigordev/events';
import { onlyMembers } from '../pools/membership.ts';
import { poolParams } from '../pools/schemas.ts';
import { standingsRepository } from './repository.ts';
import { standingsSchema } from './schemas.ts';
import { standingsService } from './service.ts';

export interface StandingsOptions {
  readonly db: Database;
}

export const standings: ApiPlugin<StandingsOptions> = async (app, { db }) => {
  const service = standingsService(standingsRepository(db));

  app.addHook('preHandler', onlyMembers(db));

  app.get(
    '/standings',
    {
      schema: {
        summary: 'Get the standings of a pool',
        description:
          'The points of every member, over the whole season and in the latest round. They follow a result within seconds. Only a member reaches a pool: anyone else gets the 404 of a pool that is not there.',
        tags: ['pools'],
        operationId: 'getPoolStandings',
        params: poolParams,
        response: { 200: standingsSchema, ...problemResponses(400, 401, 404) },
      },
    },
    async (request) => service.ofPool(request.params.poolId, userOf(request).id)
  );
};
