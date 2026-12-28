import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { serverApi } from './server-api.ts';

const request = vi.hoisted(() => ({ headers: new Headers() }));

vi.mock('next/headers', () => ({ headers: async () => request.headers }));
vi.mock('./config.ts', () => ({ getConfig: () => ({ API_URL: address() }) }));

let server: Server;
let seen: { readonly path: string | undefined; readonly cookie: string | undefined }[];

function address(): string {
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

beforeEach(async () => {
  seen = [];
  server = createServer(({ url, headers }, response) => {
    seen.push({ path: url, cookie: headers.cookie });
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
    expect(seen).toEqual([{ path: '/api/v1/me', cookie: 'gpool.session_token=abc' }]);
  });

  it('sends no cookie for a visitor who has none', async () => {
    request.headers = new Headers();

    await (await serverApi()).GET('/api/v1/me');

    expect(seen).toEqual([{ path: '/api/v1/me', cookie: undefined }]);
  });
});
