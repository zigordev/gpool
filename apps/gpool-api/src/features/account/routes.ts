import { type ApiPlugin, problemResponses } from '@zigordev/api';
import { userOf } from '@zigordev/auth/fastify';
import * as z from 'zod';
import type { IsKeeper } from '../../plugins/keeper.ts';

export const meSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.email(),
  emailVerified: z.boolean(),
  keeper: z.boolean().describe('Whether this person keeps the match data'),
});

export interface AccountOptions {
  readonly isKeeper: IsKeeper;
}

export const account: ApiPlugin<AccountOptions> = async (app, { isKeeper }) => {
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
      return { id, name, email, emailVerified, keeper: isKeeper(user) };
    }
  );
};
