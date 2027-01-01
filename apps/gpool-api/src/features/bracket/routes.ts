import { type ApiPlugin, problemResponses } from '@zigordev/api';
import type { Database } from '@zigordev/events';
import { membershipOf, onlyMembers } from '../pools/membership.ts';
import { poolParams } from '../pools/schemas.ts';
import {
  bracketPicksSchema,
  groupPickParams,
  savedGroupPickSchema,
  savedWinnerPickSchema,
  saveGroupPickBody,
  saveWinnerPickBody,
  winnerPickParams,
} from './schemas.ts';
import { bracketService } from './service.ts';

export interface BracketOptions {
  readonly db: Database;
}

const tags = ['picks'];
const locking =
  'A bracket takes picks until the first match of the season locks. The clock of the database decides.';
const forMembers =
  'Only a member reaches a pool: anyone else gets the 404 of a pool that is not there.';

export const bracket: ApiPlugin<BracketOptions> = async (app, { db }) => {
  const service = bracketService(db);

  app.addHook('preHandler', onlyMembers(db));

  app.get(
    '/bracket-picks',
    {
      schema: {
        summary: 'Get the bracket you fill in',
        description: `The groups and the knockout matches of the season, with the order and the winners that the person who asks expects. ${locking} ${forMembers}`,
        tags,
        operationId: 'getBracketPicks',
        params: poolParams,
        response: { 200: bracketPicksSchema, ...problemResponses(400, 401, 404) },
      },
    },
    async (request) => service.of(membershipOf(request, request.params))
  );

  app.put(
    '/group-picks/:groupId',
    {
      schema: {
        summary: 'Save the order you expect in a group',
        description: `Takes one place for each team of the group, and replaces the order of before. A place may stay open. ${locking} ${forMembers}`,
        tags,
        operationId: 'saveGroupPick',
        params: groupPickParams,
        body: saveGroupPickBody,
        response: { 200: savedGroupPickSchema, ...problemResponses(400, 401, 404, 409) },
      },
    },
    async (request) => {
      const { poolId, groupId } = request.params;
      const membership = membershipOf(request, request.params);
      const pick = await service.saveGroup(membership, groupId, request.body);
      request.log.info({ event: 'group_pick.saved', poolId, groupId });
      return pick;
    }
  );

  app.put(
    '/winner-picks/:matchId',
    {
      schema: {
        summary: 'Save the winner you expect of a knockout match',
        description: `Takes one team of the season, and replaces the winner of before. A team that does not reach the match in your bracket is kept, and counts once it does. ${locking} ${forMembers}`,
        tags,
        operationId: 'saveWinnerPick',
        params: winnerPickParams,
        body: saveWinnerPickBody,
        response: { 200: savedWinnerPickSchema, ...problemResponses(400, 401, 404, 409) },
      },
    },
    async (request) => {
      const { poolId, matchId } = request.params;
      const membership = membershipOf(request, request.params);
      const pick = await service.saveWinner(membership, matchId, request.body);
      request.log.info({ event: 'winner_pick.saved', poolId, matchId });
      return pick;
    }
  );
};
