import { type ApiPlugin, problemResponses } from '@zigordev/api';
import type { Database } from '@zigordev/events';
import { onlyMembers } from '../pools/membership.ts';
import { poolParams } from '../pools/schemas.ts';
import { rulesRepository } from './repository.ts';
import { listRuleSetsQuery, ruleSetsPage, rulesSchema } from './schemas.ts';
import { type RulesService, rulesService } from './service.ts';

export interface RulesOptions {
  readonly db: Database;
}

interface OnePoolOptions extends RulesOptions {
  readonly service: RulesService;
}

const tags = ['pools'];

const onePool: ApiPlugin<OnePoolOptions> = async (app, { db, service }) => {
  app.addHook('preHandler', onlyMembers(db));

  app.get(
    '/rules',
    {
      schema: {
        summary: 'Get the rules of a pool',
        description:
          'What each pick earns in this pool. Only a member reaches a pool: anyone else gets the 404 of a pool that is not there.',
        tags,
        operationId: 'getPoolRules',
        params: poolParams,
        response: { 200: rulesSchema, ...problemResponses(400, 401, 404) },
      },
    },
    async (request) => service.ofPool(request.params.poolId)
  );
};

export const rules: ApiPlugin<RulesOptions> = async (app, { db }) => {
  const service = rulesService(rulesRepository(db));

  app.get(
    '/rule-sets',
    {
      schema: {
        summary: 'List the ready-made rule sets',
        description: 'A new pool starts with a copy of one of them.',
        tags,
        operationId: 'listRuleSets',
        querystring: listRuleSetsQuery,
        response: { 200: ruleSetsPage, ...problemResponses(400, 401) },
      },
    },
    async () => service.sets()
  );

  await app.register(onePool, { prefix: '/pools/:poolId', db, service });
};
