import { randomInt } from 'node:crypto';
import { deadLetterTopicOf } from '@zigordev/events';
import { createTopics } from '@zigordev/events/testing';
import { createLogger } from '@zigordev/otel';
import { captureLogs, useApp } from '@zigordev/test/app';
import { uniqueTopic, useKafka } from '@zigordev/test/kafka';
import { useTestDatabase } from '@zigordev/test/postgres';
import { sql } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { beforeAll } from 'vitest';
import { buildApp } from '../src/app.ts';
import { readConfig } from '../src/config.ts';

const appUrl = 'http://gpool.localhost';
const password = 'correct horse battery staple';

export type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type Call = (method: Method, url: string, body?: unknown) => Promise<LightMyRequestResponse>;

export const keeperEmail = 'keeper@example.com';

export interface SignedInAppOptions {
  readonly relayInterval?: number;
  readonly pollingIntervalSeconds?: number;
}

export function useSignedInApp({ pollingIntervalSeconds, ...tuning }: SignedInAppOptions = {}) {
  const database = useTestDatabase();
  const kafka = useKafka();
  const logs = captureLogs();
  const topics = {
    requests: uniqueTopic('notifications.requests.gpool-api'),
    outcomes: uniqueTopic('notifications.outcomes.gpool-api'),
    outcomesGroup: uniqueTopic('gpool-api.notification-outcomes'),
  };
  beforeAll(async () => {
    await createTopics({ clientId: 'gpool-api-test', ...kafka }, [
      topics.requests,
      topics.outcomes,
      deadLetterTopicOf(topics.outcomes),
    ]);
  });
  const server = useApp(() =>
    buildApp({
      config: readConfig({
        OTEL_SERVICE_NAME: 'gpool-api',
        DATABASE_URL: database.url,
        AUTH_SECRET: 'a-test-secret-that-is-long-enough-for-better-auth',
        AUTH_URL: appUrl,
        KAFKA_BROKERS: kafka.brokers.join(','),
        KAFKA_USERNAME: kafka.username,
        KAFKA_PASSWORD: kafka.password,
        KEEPER_EMAILS: keeperEmail,
      }),
      logger: createLogger({ service: 'gpool-api', destination: logs }),
      notifications: { topics, ...tuning },
      work: pollingIntervalSeconds === undefined ? {} : { pollingIntervalSeconds },
    })
  );

  function callWith(headers: Readonly<Record<string, string>>): Call {
    return (method, url, body) =>
      server.app.inject({
        method,
        url,
        headers: { origin: appUrl, ...headers },
        ...(body === undefined ? {} : { payload: body as object }),
      });
  }

  async function headersOf(
    email: string,
    name = 'Ada Lovelace'
  ): Promise<Readonly<Record<string, string>>> {
    const from = { 'x-forwarded-for': `10.2.${randomInt(256)}.${randomInt(1, 255)}` };
    const visitor = callWith(from);
    const person = { email, password };
    await visitor('POST', '/api/auth/sign-up/email', { ...person, name });
    await server.app.db.execute(sql`UPDATE users SET email_verified = true WHERE email = ${email}`);
    const response = await visitor('POST', '/api/auth/sign-in/email', person);
    if (response.statusCode !== 200) {
      throw new Error(`${email} could not sign in: ${response.statusCode}`);
    }
    const cookie = [response.headers['set-cookie'] ?? []]
      .flat()
      .map((line) => line.split(';')[0])
      .join('; ');
    return { ...from, cookie };
  }

  return {
    server,
    logs,
    nobody: callWith({}),
    callWith,
    headersOf,
    signIn: async (email: string, name?: string): Promise<Call> =>
      callWith(await headersOf(email, name)),
  };
}
