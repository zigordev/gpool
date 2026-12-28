import { forbidden } from '@zigordev/api';
import { userOf } from '@zigordev/auth/fastify';
import { addLiveUpdates, type LiveUpdates, pgListener } from '@zigordev/live/server';
import type { Logger } from '@zigordev/otel';
import type { FastifyInstance } from 'fastify';
import { seasonsChannel } from '../features/seasons/live.ts';
import type { IsKeeper } from './keeper.ts';

export interface LiveOptions {
  readonly url: string;
  readonly logger: Logger;
  readonly isKeeper: IsKeeper;
}

export function serveLive(app: FastifyInstance, options: LiveOptions): LiveUpdates {
  return addLiveUpdates(app, {
    listener: pgListener({ url: options.url, logger: options.logger }),
    channelsOf: (_principal, request) => {
      if (!options.isKeeper(userOf(request))) {
        throw forbidden('Only the keeper of the match data hears its changes.');
      }
      return [seasonsChannel];
    },
  });
}
