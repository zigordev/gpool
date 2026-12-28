import { type ApiPlugin, problemResponses } from '@zigordev/api';
import type { Database } from '@zigordev/events';
import * as z from 'zod';
import { type IsKeeper, onlyKeeper } from '../../plugins/keeper.ts';
import { teamParams } from '../teams/schemas.ts';
import { playersRepository } from './repository.ts';
import {
  addedPlayers,
  addPlayersBody,
  playerParams,
  playerSchema,
  playersReadingSchema,
  readPlayersBody,
  updatePlayerBody,
} from './schemas.ts';
import { playersService } from './service.ts';

export interface PlayersOptions {
  readonly db: Database;
  readonly isKeeper: IsKeeper;
}

const forKeeper = 'Only the keeper of the match data reaches it.';

export const players: ApiPlugin<PlayersOptions> = async (app, options) => {
  const service = playersService(playersRepository(options.db));
  const tags = ['players'];

  app.addHook('preValidation', onlyKeeper(options.isKeeper));

  app.post(
    '/teams/:teamId/read-players',
    {
      schema: {
        summary: 'Read a list of players, and save nothing',
        description: `Takes the text that someone typed or pasted: one player per line, or several with commas, with the position of each or below the name of a position, and the shirt number when it is known. A table copied from a page works too. Answers the players it understood, and the lines it did not. ${forKeeper}`,
        tags,
        operationId: 'readPlayers',
        params: teamParams,
        body: readPlayersBody,
        response: { 200: playersReadingSchema, ...problemResponses(400, 401, 403, 404) },
      },
    },
    async (request) => service.read(request.params.teamId, request.body.text)
  );

  app.post(
    '/teams/:teamId/players',
    {
      schema: {
        summary: 'Add players to the squad of a team',
        description: `Adds all of them or none. ${forKeeper}`,
        tags,
        operationId: 'addPlayers',
        params: teamParams,
        body: addPlayersBody,
        response: { 201: addedPlayers, ...problemResponses(400, 401, 403, 404, 409) },
      },
    },
    async (request, reply) => {
      const { teamId } = request.params;
      const items = await service.add(teamId, request.body.players);
      request.log.info({ event: 'players.added', teamId, count: items.length });
      return reply.code(201).header('location', `/api/v1/teams/${teamId}`).send({ items });
    }
  );

  app.patch(
    '/players/:playerId',
    {
      schema: {
        summary: 'Change the name, the position or the shirt number of a player',
        description: forKeeper,
        tags,
        operationId: 'updatePlayer',
        params: playerParams,
        body: updatePlayerBody,
        response: { 200: playerSchema, ...problemResponses(400, 401, 403, 404, 409) },
      },
    },
    async (request) => {
      const player = await service.update(request.params.playerId, request.body);
      request.log.info({ event: 'player.updated', playerId: player.id });
      return player;
    }
  );

  app.delete(
    '/players/:playerId',
    {
      schema: {
        summary: 'Remove a player from the squad',
        description: `The best player of a match stays until its result names another one. ${forKeeper}`,
        tags,
        operationId: 'removePlayer',
        params: playerParams,
        response: {
          204: z.null().describe('The player is removed.'),
          ...problemResponses(400, 401, 403, 404, 409),
        },
      },
    },
    async (request, reply) => {
      await service.remove(request.params.playerId);
      request.log.info({ event: 'player.removed', playerId: request.params.playerId });
      return reply.code(204).send(null);
    }
  );
};
