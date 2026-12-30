import { type ApiPlugin, problemResponses } from '@zigordev/api';
import { userOf } from '@zigordev/auth/fastify';
import type { Database } from '@zigordev/events';
import type { FastifyRequest } from 'fastify';
import { onlyMembers } from '../pools/membership.ts';
import { type PoolParams, poolParams } from '../pools/schemas.ts';
import { type Membership, picksRepository } from './repository.ts';
import {
  getPoolRoundQuery,
  listPoolRoundsQuery,
  poolMatchParams,
  poolMatchSchema,
  poolRoundDetailSchema,
  poolRoundParams,
  poolRoundsPage,
  savedPickSchema,
  saveScorePickBody,
} from './schemas.ts';
import { picksService } from './service.ts';

export interface PicksOptions {
  readonly db: Database;
}

const tags = ['picks'];
const forMembers =
  'Only a member reaches a pool: anyone else gets the 404 of a pool that is not there.';

function membershipOf(request: FastifyRequest, { poolId }: PoolParams): Membership {
  return { poolId, userId: userOf(request).id };
}

export const picks: ApiPlugin<PicksOptions> = async (app, { db }) => {
  const service = picksService(picksRepository(db));

  app.addHook('preHandler', onlyMembers(db));

  app.get(
    '/rounds',
    {
      schema: {
        summary: 'List the rounds of a pool',
        description: `Every round of the season that the pool follows, the first one first, with how many picks the person who asks still has to make. ${forMembers}`,
        tags,
        operationId: 'listPoolRounds',
        params: poolParams,
        querystring: listPoolRoundsQuery,
        response: { 200: poolRoundsPage, ...problemResponses(400, 401, 404) },
      },
    },
    async (request) => service.rounds(membershipOf(request, request.params))
  );

  app.get(
    '/rounds/:roundId',
    {
      schema: {
        summary: 'Get one round of a pool',
        description: `The round with its matches and their results, and what one person picked and earned for each: the one who asks, or another member of the pool. The picks of somebody else show once their match has locked, for an admin too. The clock of the database decides. ${forMembers}`,
        tags,
        operationId: 'getPoolRound',
        params: poolRoundParams,
        querystring: getPoolRoundQuery,
        response: { 200: poolRoundDetailSchema, ...problemResponses(400, 401, 404) },
      },
    },
    async (request) =>
      service.round(
        membershipOf(request, request.params),
        request.params.roundId,
        request.query.memberId
      )
  );

  app.get(
    '/matches/:matchId',
    {
      schema: {
        summary: 'Get one match of a pool',
        description: `The match with its result, what the person who asks picked and earned, and what everyone in the pool picked. The picks of the others show once the match has locked, for an admin too. The clock of the database decides. ${forMembers}`,
        tags,
        operationId: 'getPoolMatch',
        params: poolMatchParams,
        response: { 200: poolMatchSchema, ...problemResponses(400, 401, 404) },
      },
    },
    async (request) => service.match(membershipOf(request, request.params), request.params.matchId)
  );

  app.put(
    '/score-picks/:matchId',
    {
      schema: {
        summary: 'Save the score you pick for a match',
        description: `Takes the goals of each team, and replaces the pick of before. Names the two teams, so a pick never lands on a match whose teams have changed since. A match takes picks from when both teams are known until it locks. The clock of the database decides. ${forMembers}`,
        tags,
        operationId: 'saveScorePick',
        params: poolMatchParams,
        body: saveScorePickBody,
        response: { 200: savedPickSchema, ...problemResponses(400, 401, 404, 409) },
      },
    },
    async (request) => {
      const { poolId, matchId } = request.params;
      const membership = membershipOf(request, request.params);
      const pick = await service.save(membership, matchId, request.body);
      request.log.info({ event: 'pick.saved', poolId, matchId });
      return pick;
    }
  );
};
