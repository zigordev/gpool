import { type ApiPlugin, problemResponses } from '@zigordev/api';
import { userOf } from '@zigordev/auth/fastify';
import type { Database } from '@zigordev/events';
import * as z from 'zod';
import type { IsKeeper } from '../../plugins/keeper.ts';
import { countMissingResults } from '../matches/repository.ts';

export const meSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.email(),
  emailVerified: z.boolean(),
  keeper: z.boolean().describe('Whether this person keeps the match data'),
  missingResults: z
    .int()
    .nonnegative()
    .describe(
      'For the keeper: how many matches of all seasons started two hours ago or earlier and have no result yet. For anyone else: 0'
    ),
});

export interface AccountOptions {
  readonly db: Database;
  readonly isKeeper: IsKeeper;
}

export const account: ApiPlugin<AccountOptions> = async (app, { db, isKeeper }) => {
  app.get(
    '/me',
    {
      schema: {
        summary: 'Say who is signed in',
        tags: ['account'],
        operationId: 'getMe',
        response: { 200: meSchema, ...problemResponses(401) },
      },
    },
    async (request) => {
      const user = userOf(request);
      const { id, name, email, emailVerified } = user;
      const keeper = isKeeper(user);
      const missingResults = keeper ? await countMissingResults(db) : 0;
      return { id, name, email, emailVerified, keeper, missingResults };
    }
  );
};
