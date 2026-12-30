import { userOf } from '@zigordev/auth/fastify';
import type { Database } from '@zigordev/events';
import { addLiveUpdates, type LiveUpdates, pgListener } from '@zigordev/live/server';
import type { Logger } from '@zigordev/otel';
import type { FastifyInstance } from 'fastify';
import { followedBy, personChannel, poolChannel } from '../features/pools/live.ts';
import { seasonChannel, seasonsChannel } from '../features/seasons/live.ts';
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
      const followed = await followedBy(options.db, person.id);
      const seasons = options.isKeeper(person)
        ? [seasonsChannel]
        : new Set(followed.map(({ seasonId }) => seasonChannel(seasonId)));
      return [
        personChannel(person.id),
        ...followed.map(({ poolId }) => poolChannel(poolId)),
        ...seasons,
      ];
    },
  });
}
