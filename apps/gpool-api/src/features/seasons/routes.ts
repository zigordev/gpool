import { type ApiPlugin, problemResponses } from '@zigordev/api';
import type { Database } from '@zigordev/events';
import * as z from 'zod';
import { type IsKeeper, onlyKeeper } from '../../plugins/keeper.ts';
import { seasonsRepository } from './repository.ts';
import {
  createSeasonBody,
  listSeasonsQuery,
  seasonDetailSchema,
  seasonParams,
  seasonsPage,
  updateSeasonBody,
} from './schemas.ts';
import { seasonsService } from './service.ts';

export interface SeasonsOptions {
  readonly db: Database;
  readonly isKeeper: IsKeeper;
}

const forKeeper = 'Only the keeper of the match data reaches it.';

export const seasons: ApiPlugin<SeasonsOptions> = async (app, options) => {
  const service = seasonsService(seasonsRepository(options.db));
  const tags = ['seasons'];

  app.addHook('preValidation', onlyKeeper(options.isKeeper));

  app.get(
    '',
    {
      schema: {
        summary: 'List the seasons',
        description: `Every season of every competition, the newest first. ${forKeeper}`,
        tags,
        operationId: 'listSeasons',
        querystring: listSeasonsQuery,
        response: { 200: seasonsPage, ...problemResponses(400, 401, 403) },
      },
    },
    async (request) => service.list(request.query)
  );

  app.post(
    '',
    {
      schema: {
        summary: 'Add a season',
        description: `Makes the season with its stages, its groups and its rounds, as the format says. It is a season of a known competition, or of a new one. ${forKeeper}`,
        tags,
        operationId: 'createSeason',
        body: createSeasonBody,
        response: { 201: seasonDetailSchema, ...problemResponses(400, 401, 403, 409) },
      },
    },
    async (request, reply) => {
      const season = await service.create(request.body);
      request.log.info({ event: 'season.created', seasonId: season.id });
      return reply.code(201).header('location', `/api/v1/seasons/${season.id}`).send(season);
    }
  );

  app.get(
    '/:seasonId',
    {
      schema: {
        summary: 'Get one season',
        description: `The season with its stages, groups, rounds and teams, and what its bracket still lacks. ${forKeeper}`,
        tags,
        operationId: 'getSeason',
        params: seasonParams,
        response: { 200: seasonDetailSchema, ...problemResponses(400, 401, 403, 404) },
      },
    },
    async (request) => service.get(request.params.seasonId)
  );

  app.patch(
    '/:seasonId',
    {
      schema: {
        summary: 'Rename a season or its competition',
        description: forKeeper,
        tags,
        operationId: 'updateSeason',
        params: seasonParams,
        body: updateSeasonBody,
        response: { 200: seasonDetailSchema, ...problemResponses(400, 401, 403, 404, 409) },
      },
    },
    async (request) => {
      const season = await service.update(request.params.seasonId, request.body);
      request.log.info({ event: 'season.renamed', seasonId: season.id });
      return season;
    }
  );

  app.delete(
    '/:seasonId',
    {
      schema: {
        summary: 'Delete a season',
        description: `Deletes the season with everything in it, and its competition when no other season is left. A season that a pool follows stays. ${forKeeper}`,
        tags,
        operationId: 'deleteSeason',
        params: seasonParams,
        response: {
          204: z.null().describe('The season is deleted.'),
          ...problemResponses(400, 401, 403, 404, 409),
        },
      },
    },
    async (request, reply) => {
      await service.remove(request.params.seasonId);
      request.log.info({ event: 'season.deleted', seasonId: request.params.seasonId });
      return reply.code(204).send(null);
    }
  );
};
