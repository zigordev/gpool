import { userOf } from '@zigordev/auth/fastify';
import type { Database } from '@zigordev/events';
import { addLiveUpdates, type LiveUpdates, pgListener } from '@zigordev/live/server';
import type { Logger } from '@zigordev/otel';
import type { FastifyInstance } from 'fastify';
import { personChannel, poolChannelsOf } from '../features/pools/live.ts';
import { seasonsChannel } from '../features/seasons/live.ts';
import type { IsKeeper } from './keeper.ts';

export interface LiveOptions {
  readonly url: string;
  readonly db: Database;
  readonly logger: Logger;
  readonly isKeeper: IsKeeper;
}

export function serveLive(app: FastifyInstance, options: LiveOptions): LiveUpdates {
  return addLiveUpdates(app, {
    listener: pgListener({ url: options.url, logger: options.logger }),
    channelsOf: async (_principal, request) => {
      const person = userOf(request);
      return [
        personChannel(person.id),
        ...(await poolChannelsOf(options.db, person.id)),
        ...(options.isKeeper(person) ? [seasonsChannel] : []),
      ];
    },
  });
}
