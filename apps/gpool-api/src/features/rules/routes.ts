import { type ApiPlugin, problemResponses } from '@zigordev/api';
import { userOf } from '@zigordev/auth/fastify';
import type { Database } from '@zigordev/events';
import { onlyAdmins, onlyMembers } from '../pools/membership.ts';
import { poolParams } from '../pools/schemas.ts';
import type { ScoreLater } from '../scoring/queue.ts';
import { rulesRepository } from './repository.ts';
import { listRuleSetsQuery, ruleSetsPage, rulesSchema, saveRulesBody } from './schemas.ts';
import { type RulesService, rulesService } from './service.ts';

export interface RulesOptions {
  readonly db: Database;
  readonly scoreLater: ScoreLater;
}

interface OnePoolOptions {
  readonly db: Database;
  readonly service: RulesService;
}

const tags = ['pools'];
const forMembers =
  'Only a member reaches a pool: anyone else gets the 404 of a pool that is not there.';

const onePool: ApiPlugin<OnePoolOptions> = async (app, { db, service }) => {
  app.addHook('preHandler', onlyMembers(db));

  app.get(
    '/rules',
    {
      schema: {
        summary: 'Get the rules of a pool',
        description: `The games that this pool plays, and what each pick earns in them. ${forMembers}`,
        tags,
        operationId: 'getPoolRules',
        params: poolParams,
        response: { 200: rulesSchema, ...problemResponses(400, 401, 404) },
      },
    },
    async (request) => service.ofPool(request.params.poolId)
  );

  app.put(
    '/rules',
    {
      preHandler: onlyAdmins(db),
      schema: {
        summary: 'Change the rules of a pool',
        description: `Takes all the points at once. They count for every round, the ones that are over too: a few seconds later, the whole pool is counted again. Refuses a game that gives nothing, a line that gives less than an easier one, and a bracket for a season without a knockout. Only an admin of the pool may do it. ${forMembers}`,
        tags,
        operationId: 'savePoolRules',
        params: poolParams,
        body: saveRulesBody,
        response: { 200: rulesSchema, ...problemResponses(400, 401, 403, 404) },
      },
    },
    async (request) => {
      const { poolId } = request.params;
      if (await service.save(poolId, request.body, userOf(request).id)) {
        request.log.info({ event: 'pool.rules_changed', poolId });
      }
      return request.body;
    }
  );
};

export const rules: ApiPlugin<RulesOptions> = async (app, { db, scoreLater }) => {
  const service = rulesService(rulesRepository(db, scoreLater));

  app.get(
    '/rule-sets',
    {
      schema: {
        summary: 'List the ready-made rule sets',
        description:
          'A new pool starts with a copy of one of them. It leaves out the games that its season cannot run.',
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
