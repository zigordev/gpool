import { type ApiPlugin, problemResponses } from '@zigordev/api';
import type { Database } from '@zigordev/events';
import * as z from 'zod';
import { type IsKeeper, onlyKeeper } from '../../plugins/keeper.ts';
import type { ScoreLater } from '../scoring/queue.ts';
import { seasonParams } from '../seasons/schemas.ts';
import { matchesRepository } from './repository.ts';
import {
  matchDetailSchema,
  matchesReadingSchema,
  matchParams,
  readMatchesBody,
  roundDetailSchema,
  roundParams,
  savedMatches,
  saveMatchesBody,
  updateMatchBody,
} from './schemas.ts';
import { matchesService } from './service.ts';

export interface MatchesOptions {
  readonly db: Database;
  readonly isKeeper: IsKeeper;
  readonly scoreLater: ScoreLater;
}

const forKeeper = 'Only the keeper of the match data reaches it.';

export const matches: ApiPlugin<MatchesOptions> = async (app, options) => {
  const service = matchesService(matchesRepository(options.db, options.scoreLater));
  const tags = ['matches'];

  app.addHook('preValidation', onlyKeeper(options.isKeeper));

  app.post(
    '/seasons/:seasonId/read-matches',
    {
      schema: {
        summary: 'Read a list of matches, and save nothing',
        description: `Takes the text that someone typed or pasted: the day, the time and the two teams of each match, on one line or on several, and the name of a round before its matches when the list has one. A page copied from a website works too. The number of a knockout match and the place of a team that nobody knows yet, such as 1A or Winner Match 37, are kept as its place in the bracket. Finds the round of each match, and tells the matches that Gpool has already from new ones and from changes. Answers what is new, and the lines it did not understand. ${forKeeper}`,
        tags,
        operationId: 'readMatches',
        params: seasonParams,
        body: readMatchesBody,
        response: { 200: matchesReadingSchema, ...problemResponses(400, 401, 403, 404) },
      },
    },
    async (request) =>
      service.read(request.params.seasonId, request.body.text, request.body.timeZone)
  );

  app.post(
    '/seasons/:seasonId/save-matches',
    {
      schema: {
        summary: 'Add matches to a season, and change some it has',
        description: `Saves all of them or none. A match with a matchId is changed, and one without it is added. A match with a result keeps its round, its teams and its kick-off until the result is removed. ${forKeeper}`,
        tags,
        operationId: 'saveMatches',
        params: seasonParams,
        body: saveMatchesBody,
        response: { 200: savedMatches, ...problemResponses(400, 401, 403, 404, 409) },
      },
    },
    async (request) => {
      const { seasonId } = request.params;
      const items = await service.save(seasonId, request.body.matches);
      request.log.info({ event: 'matches.saved', seasonId, count: items.length });
      return { items };
    }
  );

  app.get(
    '/rounds/:roundId',
    {
      schema: {
        summary: 'Get one round',
        description: `The round with its matches and their results, by kick-off. ${forKeeper}`,
        tags,
        operationId: 'getRound',
        params: roundParams,
        response: { 200: roundDetailSchema, ...problemResponses(400, 401, 403, 404) },
      },
    },
    async (request) => service.getRound(request.params.roundId)
  );

  app.get(
    '/matches/:matchId',
    {
      schema: {
        summary: 'Get one match',
        description: `The match with its round and its result. ${forKeeper}`,
        tags,
        operationId: 'getMatch',
        params: matchParams,
        response: { 200: matchDetailSchema, ...problemResponses(400, 401, 403, 404) },
      },
    },
    async (request) => service.get(request.params.matchId)
  );

  app.patch(
    '/matches/:matchId',
    {
      schema: {
        summary: 'Change the kick-off, the teams or the place in the bracket of a match',
        description: `Changes the fields that are sent, and leaves the others. Only a knockout match has a number and origins. A match with a result keeps its round, its teams and its kick-off until the result is removed. ${forKeeper}`,
        tags,
        operationId: 'updateMatch',
        params: matchParams,
        body: updateMatchBody,
        response: { 200: matchDetailSchema, ...problemResponses(400, 401, 403, 404, 409) },
      },
    },
    async (request) => {
      const match = await service.update(request.params.matchId, request.body);
      request.log.info({ event: 'match.updated', matchId: match.id });
      return match;
    }
  );

  app.delete(
    '/matches/:matchId',
    {
      schema: {
        summary: 'Remove a match',
        description: `A match with a result stays until its result is removed. ${forKeeper}`,
        tags,
        operationId: 'removeMatch',
        params: matchParams,
        response: {
          204: z.null().describe('The match is removed.'),
          ...problemResponses(400, 401, 403, 404, 409),
        },
      },
    },
    async (request, reply) => {
      await service.remove(request.params.matchId);
      request.log.info({ event: 'match.removed', matchId: request.params.matchId });
      return reply.code(204).send(null);
    }
  );
};
