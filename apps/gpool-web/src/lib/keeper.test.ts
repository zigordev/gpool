import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { requireKeeper, signedInKeeper } from './keeper.ts';

const auth = vi.hoisted(() => ({ requireUser: vi.fn() }));
const log = vi.hoisted(() => ({ warn: vi.fn() }));

vi.mock('next/headers', () => ({
  headers: async () => new Headers({ cookie: 'gpool.session_token=abc' }),
}));
vi.mock('./auth.ts', () => auth);
vi.mock('./logger.ts', () => ({ getLogger: () => log }));
vi.mock('./config.ts', () => ({
  getConfig: () => ({ API_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}` }),
}));

let server: Server;
let answer: { status: number; body: unknown };

beforeEach(async () => {
  answer = { status: 200, body: { keeper: true, missingResults: 3 } };
  server = createServer((_request, response) => {
    response.writeHead(answer.status, { 'content-type': 'application/json' });
    response.end(JSON.stringify(answer.body));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
});

afterEach(async () => {
  await new Promise((resolve) => server.close(resolve));
  vi.clearAllMocks();
});

describe('whether the person signed in keeps the match data', () => {
  it('is what the API says, with how many results are missing', async () => {
    expect(await signedInKeeper()).toMatchObject({ missingResults: 3 });

    answer = { status: 200, body: { keeper: false, missingResults: 0 } };
    expect(await signedInKeeper()).toBeUndefined();
    expect(log.warn).not.toHaveBeenCalled();
  });

  it('is no while the API cannot say, and the log says why', async () => {
    answer = { status: 503, body: {} };

    expect(await signedInKeeper()).toBeUndefined();

    expect(log.warn).toHaveBeenCalledWith({
      event: 'api.unreachable',
      error: new Error('the API answered 503 for the account'),
    });
  });
});

describe("the check of a keeper's page", () => {
  it('lets the keeper through, once they are signed in', async () => {
    await requireKeeper('/data');

    expect(auth.requireUser).toHaveBeenCalledWith('/data');
  });

  it('answers 404 to anyone else, so that the page gives nothing away', async () => {
    answer = { status: 200, body: { keeper: false } };

    await expect(requireKeeper('/data')).rejects.toHaveProperty(
      'digest',
      'NEXT_HTTP_ERROR_FALLBACK;404'
    );
  });

  it('fails while the API cannot say, and never calls the keeper a stranger', async () => {
    answer = { status: 503, body: {} };

    await expect(requireKeeper('/data')).rejects.toThrow('the API answered 503 for the account');
  });
});
