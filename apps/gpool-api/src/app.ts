import { type Authenticate, addDatabase, addHealthComponent, createApi } from '@zigordev/api';
import { createAuth } from '@zigordev/auth';
import { authenticateWith, serveAuth } from '@zigordev/auth/fastify';
import { startEvents } from '@zigordev/events';
import { startFlags } from '@zigordev/flags';
import type { Logger } from '@zigordev/otel';
import { type Config, kafkaOf, signInOf } from './config.ts';
import { devices as devicesTable } from './db/schema.ts';
import { account } from './features/account/routes.ts';
import { bracket } from './features/bracket/routes.ts';
import { forgetDevice } from './features/devices/repository.ts';
import { devices } from './features/devices/routes.ts';
import { poolEmailQueue } from './features/invitations/mail.ts';
import { invitations } from './features/invitations/routes.ts';
import { matches } from './features/matches/routes.ts';
import { members } from './features/members/routes.ts';
import { picks } from './features/picks/routes.ts';
import { players } from './features/players/routes.ts';
import { leaveEveryPool, logLeaving } from './features/pools/leaving.ts';
import { pools } from './features/pools/routes.ts';
import { results } from './features/results/routes.ts';
import { rules } from './features/rules/routes.ts';
import { seasons } from './features/seasons/routes.ts';
import { standings } from './features/standings/routes.ts';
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
import { prepareWork, type WorkTuning } from './work.ts';

export interface NotificationsTuning {
  readonly topics?: NotificationTopics;
  readonly relayInterval?: number;
}

export interface AppOptions {
  readonly config: Config;
  readonly logger: Logger;
  readonly notifications?: NotificationsTuning;
  readonly work?: WorkTuning | false;
}

export async function buildApp(options: AppOptions) {
  const { config, logger } = options;
  const service = config.OTEL_SERVICE_NAME;
  const signIn = signInOf(config);
  let sessions: Authenticate | undefined;
  const app = await createApi({
    service,
    logger,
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
        { name: 'picks', description: 'What the person who is signed in picks in a pool' },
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
        product: { ...product, site: signIn.config.AUTH_URL },
        logger,
      }),
      deleteUserData: async (userId) => {
        for (const left of await leaveEveryPool(db, userId, queue)) {
          logLeaving(logger, left);
        }
      },
    });
    sessions = authenticateWith(auth);
    await serveAuth(app, auth);
    serveLive(app, { url: config.DATABASE_URL, db, logger, isKeeper });
  }
  const work = prepareWork({ config, logger, db, ...(options.work || {}) });
  app.addHook('onClose', () => work.stop());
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
  await app.register(account, { prefix: '/api/v1', db, isKeeper });
  await app.register(devices, { prefix: '/api/v1/devices', db });
  await app.register(seasons, { prefix: '/api/v1/seasons', db, isKeeper });
  await app.register(teams, { prefix: '/api/v1', db, isKeeper });
  await app.register(players, { prefix: '/api/v1', db, isKeeper });
  await app.register(matches, { prefix: '/api/v1', db, isKeeper });
  await app.register(results, {
    prefix: '/api/v1',
    db,
    isKeeper,
    scoreLater: work.scoreLater,
  });
  await app.register(pools, { prefix: '/api/v1', db });
  await app.register(rules, {
    prefix: '/api/v1',
    db,
    scorePoolLater: work.scorePoolLater,
  });
  await app.register(standings, { prefix: '/api/v1/pools/:poolId', db });
  await app.register(picks, { prefix: '/api/v1/pools/:poolId', db });
  await app.register(bracket, { prefix: '/api/v1/pools/:poolId', db });
  await app.register(members, { prefix: '/api/v1', db, queue });
  await app.register(invitations, {
    prefix: '/api/v1',
    db,
    queue,
    personOf: async (request) => (await sessions?.(request))?.id,
  });
  await app.ready();
  if (options.work !== false) {
    await work.start().catch(async (error: unknown) => {
      await app.close();
      throw error;
    });
  }
  return app;
}

export type App = Awaited<ReturnType<typeof buildApp>>;
