import { type ApiPlugin, problemResponses } from '@zigordev/api';
import type { Database } from '@zigordev/events';
import * as z from 'zod';
import { type IsKeeper, onlyKeeper } from '../../plugins/keeper.ts';
import { playersRepository } from '../players/repository.ts';
import type { ScoreLater } from '../scoring/queue.ts';
import { seasonParams } from '../seasons/schemas.ts';
import { teamsRepository } from './repository.ts';
import {
  addedTeams,
  addTeamsBody,
  readTeamsBody,
  teamDetailSchema,
  teamParams,
  teamSchema,
  teamsReadingSchema,
  updateTeamBody,
} from './schemas.ts';
import { teamsService } from './service.ts';

export interface TeamsOptions {
  readonly db: Database;
  readonly isKeeper: IsKeeper;
  readonly scoreLater: ScoreLater;
}

const forKeeper = 'Only the keeper of the match data reaches it.';

export const teams: ApiPlugin<TeamsOptions> = async (app, options) => {
  const { db, scoreLater } = options;
  const service = teamsService(teamsRepository(db, scoreLater), playersRepository(db));
  const tags = ['teams'];

  app.addHook('preValidation', onlyKeeper(options.isKeeper));

  app.post(
    '/seasons/:seasonId/read-teams',
    {
      schema: {
        summary: 'Read a list of teams, and save nothing',
        description: `Takes the text that someone typed or pasted: one team per line, or several with commas, and the letter of a group before its teams. Answers the teams it understood, each with its name in English and in Spanish, and the lines it did not. ${forKeeper}`,
        tags,
        operationId: 'readTeams',
        params: seasonParams,
        body: readTeamsBody,
        response: { 200: teamsReadingSchema, ...problemResponses(400, 401, 403, 404) },
      },
    },
    async (request) => service.read(request.params.seasonId, request.body.text)
  );

  app.post(
    '/seasons/:seasonId/teams',
    {
      schema: {
        summary: 'Add teams to a season',
        description: `Adds all of them or none. ${forKeeper}`,
        tags,
        operationId: 'addTeams',
        params: seasonParams,
        body: addTeamsBody,
        response: { 201: addedTeams, ...problemResponses(400, 401, 403, 404, 409) },
      },
    },
    async (request, reply) => {
      const { seasonId } = request.params;
      const items = await service.add(seasonId, request.body.teams);
      request.log.info({ event: 'teams.added', seasonId, count: items.length });
      return reply.code(201).header('location', `/api/v1/seasons/${seasonId}`).send({ items });
    }
  );

  app.get(
    '/teams/:teamId',
    {
      schema: {
        summary: 'Get a team with its squad',
        description: forKeeper,
        tags,
        operationId: 'getTeam',
        params: teamParams,
        response: { 200: teamDetailSchema, ...problemResponses(400, 401, 403, 404) },
      },
    },
    async (request) => service.get(request.params.teamId)
  );

  app.patch(
    '/teams/:teamId',
    {
      schema: {
        summary: 'Rename a team, or move it to another group',
        description: `A team that has matches stays in its group. ${forKeeper}`,
        tags,
        operationId: 'updateTeam',
        params: teamParams,
        body: updateTeamBody,
        response: { 200: teamSchema, ...problemResponses(400, 401, 403, 404, 409) },
      },
    },
    async (request) => {
      const team = await service.update(request.params.teamId, request.body);
      request.log.info({ event: 'team.updated', teamId: team.id });
      return team;
    }
  );

  app.delete(
    '/teams/:teamId',
    {
      schema: {
        summary: 'Remove a team from its season',
        description: `A team that has matches stays until they are removed. ${forKeeper}`,
        tags,
        operationId: 'removeTeam',
        params: teamParams,
        response: {
          204: z.null().describe('The team is removed.'),
          ...problemResponses(400, 401, 403, 404, 409),
        },
      },
    },
    async (request, reply) => {
      await service.remove(request.params.teamId);
      request.log.info({ event: 'team.removed', teamId: request.params.teamId });
      return reply.code(204).send(null);
    }
  );
};
