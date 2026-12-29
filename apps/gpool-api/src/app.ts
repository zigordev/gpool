import { type Authenticate, addDatabase, addHealthComponent, createApi } from '@zigordev/api';
import { createAuth } from '@zigordev/auth';
import { authenticateWith, serveAuth } from '@zigordev/auth/fastify';
import { startEvents } from '@zigordev/events';
import { startFlags } from '@zigordev/flags';
import type { Logger } from '@zigordev/otel';
import { type Config, kafkaOf, signInOf } from './config.ts';
import { devices as devicesTable } from './db/schema.ts';
import { account } from './features/account/routes.ts';
import { forgetDevice } from './features/devices/repository.ts';
import { devices } from './features/devices/routes.ts';
import { logEmails, poolEmailQueue } from './features/invitations/mail.ts';
import { invitations } from './features/invitations/routes.ts';
import { matches } from './features/matches/routes.ts';
import { players } from './features/players/routes.ts';
import { leaveEveryPool } from './features/pools/leaving.ts';
import { pools } from './features/pools/routes.ts';
import { results } from './features/results/routes.ts';
import { seasons } from './features/seasons/routes.ts';
import { teams } from './features/teams/routes.ts';
import { keepersOf } from './plugins/keeper.ts';
import { serveLive } from './plugins/live.ts';
import {
  type NotificationTopics,
  notificationOutcomes,
  notificationTopicsOf,
} from './plugins/notifications.ts';
import { sendAuthEmails } from './plugins/sign-in.ts';
import { product } from './product.ts';

export interface NotificationsTuning {
  readonly topics?: NotificationTopics;
  readonly relayInterval?: number;
}

export interface AppOptions {
  readonly config: Config;
  readonly logger: Logger;
  readonly notifications?: NotificationsTuning;
}

const callsOfAnAddress = { max: 3000, windowMs: 60_000 };

export async function buildApp(options: AppOptions) {
  const { config, logger } = options;
  const service = config.OTEL_SERVICE_NAME;
  const signIn = signInOf(config);
  let sessions: Authenticate | undefined;
  const app = await createApi({
    service,
    logger,
    rateLimit: callsOfAnAddress,
    docs: {
      title: `${product.displayName} API`,
      description: `The API of ${product.displayName}`,
      version: '1.0.0',
      tags: [
        { name: 'account', description: 'The person who is signed in' },
        { name: 'devices', description: 'The phones that receive push messages' },
        { name: 'seasons', description: 'The seasons of each competition, for the keeper' },
        { name: 'teams', description: 'The teams of a season, for the keeper' },
        { name: 'players', description: 'The squad of each team, for the keeper' },
        {
          name: 'matches',
          description: 'The rounds of a season and their matches, for the keeper',
        },
        { name: 'results', description: 'The result of each match, for the keeper' },
        { name: 'pools', description: 'The pools of the person who is signed in' },
        { name: 'invitations', description: 'The invite links of the pools' },
      ],
    },
    authenticate: (request) => sessions?.(request),
  });
  const db = addDatabase(app, { url: config.DATABASE_URL, schema: { devices: devicesTable } });
  const topics = options.notifications?.topics ?? notificationTopicsOf(service);
  const isKeeper = keepersOf(config.KEEPER_EMAILS);
  const queue = poolEmailQueue({
    app: service,
    topic: topics.requests,
    site: signIn?.config.AUTH_URL,
  });
  if (signIn !== undefined) {
    const auth = createAuth({
      appName: product.name,
      displayName: product.displayName,
      config: signIn.config,
      methods: signIn.methods,
      appSchemes: [product.name],
      db,
      logger,
      sendEmail: sendAuthEmails({
        db,
        app: service,
        topic: topics.requests,
        product: product.displayName,
        logger,
      }),
      deleteUserData: async (userId) => {
        const { deleted, passedOn, emails } = await leaveEveryPool(db, userId, queue);
        for (const poolId of deleted) {
          logger.info({ event: 'pool.deleted', poolId });
        }
        for (const poolId of passedOn) {
          logger.info({ event: 'pool.admin_passed_on', poolId });
        }
        logEmails(logger, emails);
      },
    });
    sessions = authenticateWith(auth);
    await serveAuth(app, auth);
    serveLive(app, { url: config.DATABASE_URL, db, logger, isKeeper });
  }
  const flags = await startFlags({ app: service, file: config.FLAGS_FILE });
  addHealthComponent(app, flags.health);
  app.addHook('onClose', () => flags.stop());
  const kafka = kafkaOf(config);
  if (kafka !== undefined) {
    const relayInterval = options.notifications?.relayInterval;
    const events = startEvents({
      connection: kafka,
      db,
      logger,
      consumers: [notificationOutcomes({ topics, logger, forgetDevice })],
      ...(relayInterval === undefined ? {} : { relay: { interval: relayInterval } }),
    });
    addHealthComponent(app, events.health);
    addHealthComponent(app, events.topics);
    app.addHook('onClose', () => events.stop());
  }
  await app.register(account, { prefix: '/api/v1', isKeeper });
  await app.register(devices, { prefix: '/api/v1/devices', db });
  await app.register(seasons, { prefix: '/api/v1/seasons', db, isKeeper });
  await app.register(teams, { prefix: '/api/v1', db, isKeeper });
  await app.register(players, { prefix: '/api/v1', db, isKeeper });
  await app.register(matches, { prefix: '/api/v1', db, isKeeper });
  await app.register(results, { prefix: '/api/v1', db, isKeeper });
  await app.register(pools, { prefix: '/api/v1', db });
  await app.register(invitations, {
    prefix: '/api/v1',
    db,
    queue,
    personOf: async (request) => (await sessions?.(request))?.id,
  });
  await app.ready();
  return app;
}

export type App = Awaited<ReturnType<typeof buildApp>>;
