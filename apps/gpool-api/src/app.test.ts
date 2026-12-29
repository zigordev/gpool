import { createLogger } from '@zigordev/otel';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type App, buildApp } from './app.ts';
import { readConfig } from './config.ts';

let app: App;
let lines: string[];

beforeEach(async () => {
  lines = [];
  const config = readConfig({
    OTEL_SERVICE_NAME: 'gpool-api',
    DATABASE_URL: 'postgresql://nobody@127.0.0.1:1/nothing',
  });
  const logger = createLogger({
    service: config.OTEL_SERVICE_NAME,
    destination: { write: (line: string) => lines.push(line) },
  });
  app = await buildApp({ config, logger, work: false });
});

afterEach(async () => {
  await app.close();
  vi.unstubAllEnvs();
});

describe('GET /health', () => {
  it('answers 503 error, naming the database, while the database cannot be reached', async () => {
    vi.stubEnv('OTEL_SERVICE_VERSION', '1f3a9c2');
    const response = await app.inject({ method: 'GET', url: '/health' });

    expect(response.statusCode).toBe(503);
    expect(response.json()).toEqual({
      status: 'error',
      service: 'gpool-api',
      version: '1f3a9c2',
      components: { db: { status: 'down' }, flags: { status: 'up' } },
    });
  });

  it('writes no log line', async () => {
    await app.inject({ method: 'GET', url: '/health' });

    expect(lines).toEqual([]);
  });
});

describe("the template's examples, which Gpool leaves out", () => {
  it.each([
    ['GET', '/api/v1/hello'],
    ['GET', '/api/v1/notes'],
    ['POST', '/api/v1/devices/test-push'],
    ['GET', '/api/v1/live'],
  ] as const)('%s %s answers 404', async (method, url) => {
    const response = await app.inject({ method, url });

    expect(response.statusCode).toBe(404);
  });
});

describe('the calls that one address may make', () => {
  it('are enough for an office that shares it', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/me' });

    expect(response.headers).toMatchObject({
      'x-ratelimit-limit': '3000',
      'x-ratelimit-reset': '60',
    });
  });
});

describe('a path that no route matches', () => {
  it('answers 404', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/nothing' });

    expect(response.statusCode).toBe(404);
  });
});

describe('sign-in, while its settings are absent', () => {
  it('serves no sign-in routes, and the account route answers 401', async () => {
    const signIn = await app.inject({
      method: 'POST',
      url: '/api/auth/sign-in/email',
      payload: {},
    });
    const me = await app.inject({ method: 'GET', url: '/api/v1/me' });

    expect(signIn.statusCode).toBe(404);
    expect(me.statusCode).toBe(401);
  });
});
