import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { serverApi } from './server-api.ts';

const request = vi.hoisted(() => ({ headers: new Headers() }));

vi.mock('next/headers', () => ({ headers: async () => request.headers }));
vi.mock('./config.ts', () => ({ getConfig: () => ({ API_URL: address() }) }));

let server: Server;
let seen: IncomingHttpHeaders[];

function address(): string {
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

beforeEach(async () => {
  seen = [];
  server = createServer(({ headers }, response) => {
    seen.push(headers);
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify({ name: 'Ada Lovelace' }));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
});

afterEach(async () => {
  await new Promise((resolve) => server.close(resolve));
});

describe('serverApi', () => {
  it('asks the API as the person the page is for, with their cookie', async () => {
    request.headers = new Headers({ cookie: 'gpool.session_token=abc' });

    const { data } = await (await serverApi()).GET('/api/v1/me');

    expect(data).toMatchObject({ name: 'Ada Lovelace' });
    expect(seen).toEqual([expect.objectContaining({ cookie: 'gpool.session_token=abc' })]);
  });

  it('names the address of the visitor, so that the API counts the calls of each on their own', async () => {
    request.headers = new Headers({
      'cf-connecting-ip': '203.0.113.7',
      'x-forwarded-for': '203.0.113.7, 10.0.0.2',
      'user-agent': 'a browser',
    });

    await (await serverApi()).GET('/api/v1/me');

    expect(seen).toEqual([
      expect.objectContaining({
        'cf-connecting-ip': '203.0.113.7',
        'x-forwarded-for': '203.0.113.7, 10.0.0.2',
      }),
    ]);
    expect(seen[0]?.['user-agent']).not.toBe('a browser');
  });

  it('sends nothing that the visitor does not have', async () => {
    request.headers = new Headers();

    await (await serverApi()).GET('/api/v1/me');

    for (const name of ['cookie', 'cf-connecting-ip', 'x-forwarded-for']) {
      expect(seen[0]).not.toHaveProperty(name);
    }
  });
});
