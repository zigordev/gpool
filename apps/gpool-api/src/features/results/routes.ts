import { type ApiPlugin, problemResponses } from '@zigordev/api';
import type { Database } from '@zigordev/events';
import * as z from 'zod';
import { type IsKeeper, onlyKeeper } from '../../plugins/keeper.ts';
import { matchesRepository } from '../matches/repository.ts';
import { matchParams } from '../matches/schemas.ts';
import { matchesService } from '../matches/service.ts';
import { playersRepository } from '../players/repository.ts';
import type { ScoreLater } from '../scoring/queue.ts';
import { resultsRepository } from './repository.ts';
import { resultSchema, saveResultBody } from './schemas.ts';
import { resultsService } from './service.ts';

export interface ResultsOptions {
  readonly db: Database;
  readonly isKeeper: IsKeeper;
  readonly scoreLater: ScoreLater;
}

const forKeeper = 'Only the keeper of the match data reaches it.';

export const results: ApiPlugin<ResultsOptions> = async (app, options) => {
  const { db, isKeeper, scoreLater } = options;
  const service = resultsService(resultsRepository(db, scoreLater), (tx = db) => ({
    matchOf: matchesService(matchesRepository(tx, scoreLater)).get,
    teamOf: playersRepository(tx).teamOf,
  }));
  const tags = ['results'];

  app.addHook('preValidation', onlyKeeper(isKeeper));

  app.put(
    '/matches/:matchId/result',
    {
      schema: {
        summary: 'Save the result of a match',
        description: `Takes the goals after 90 minutes and, for a match that needs a winner, the goals after extra time and the kicks scored on penalties. Saves it whether or not the match has a result already. ${forKeeper}`,
        tags,
        operationId: 'saveResult',
        params: matchParams,
        body: saveResultBody,
        response: { 200: resultSchema, ...problemResponses(400, 401, 403, 404, 409) },
      },
    },
    async (request) => {
      const { matchId } = request.params;
      const result = await service.save(matchId, request.body);
      request.log.info({ event: 'result.saved', matchId });
      return result;
    }
  );

  app.delete(
    '/matches/:matchId/result',
    {
      schema: {
        summary: 'Remove the result of a match',
        description: forKeeper,
        tags,
        operationId: 'removeResult',
        params: matchParams,
        response: {
          204: z.null().describe('The result is removed.'),
          ...problemResponses(400, 401, 403, 404),
        },
      },
    },
    async (request, reply) => {
      const { matchId } = request.params;
      await service.remove(matchId);
      request.log.info({ event: 'result.removed', matchId });
      return reply.code(204).send(null);
    }
  );
};
