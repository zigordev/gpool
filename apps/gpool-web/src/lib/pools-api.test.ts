import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { family, office } from '../../test/pools.ts';
import { requirePool, signedInPools } from './pools-api.ts';

const auth = vi.hoisted(() => ({
  requireUser: vi.fn(),
  signedInUser: vi.fn(async (): Promise<unknown> => ({ name: 'Ada Lovelace' })),
}));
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
let asked: (string | undefined)[];

beforeEach(async () => {
  asked = [];
  answer = { status: 200, body: { items: [office, family] } };
  server = createServer((request, response) => {
    asked.push(request.url);
    response.writeHead(answer.status, { 'content-type': 'application/json' });
    response.end(JSON.stringify(answer.body));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
});

afterEach(async () => {
  await new Promise((resolve) => server.close(resolve));
  vi.clearAllMocks();
});

describe('the pools of the person signed in', () => {
  it('are the ones that the API lists', async () => {
    expect(await signedInPools()).toEqual([office, family]);
    expect(asked).toEqual(['/api/v1/pools?limit=100']);
    expect(log.warn).not.toHaveBeenCalled();
  });

  it('are none for a visitor, and the API is not asked', async () => {
    auth.signedInUser.mockResolvedValueOnce(null);

    expect(await signedInPools()).toEqual([]);
    expect(asked).toEqual([]);
  });

  it('are none while the API cannot say, and the log says why', async () => {
    answer = { status: 503, body: {} };

    expect(await signedInPools()).toEqual([]);

    expect(log.warn).toHaveBeenCalledWith({
      event: 'api.unreachable',
      error: new Error('the API answered 503 for the pools'),
    });
  });
});

describe("the check of a pool's page", () => {
  it('lets a member through, and sends a visitor back to the same page after signing in', async () => {
    expect(await requirePool('k7qp4dxm', '/history')).toEqual(office);
    expect(await requirePool('m3t8wz2c')).toEqual(family);

    expect(auth.requireUser.mock.calls).toEqual([['/p/k7qp4dxm/history'], ['/p/m3t8wz2c']]);
  });

  it('answers 404 to anyone else, so that the address gives nothing away', async () => {
    await expect(requirePool('zzzzzzzz')).rejects.toHaveProperty(
      'digest',
      'NEXT_HTTP_ERROR_FALLBACK;404'
    );
    await expect(requirePool('a b/c')).rejects.toHaveProperty(
      'digest',
      'NEXT_HTTP_ERROR_FALLBACK;404'
    );
    expect(auth.requireUser).toHaveBeenLastCalledWith('/p/a%20b%2Fc');
  });

  it('fails while the API cannot say, and never calls a member a stranger', async () => {
    answer = { status: 503, body: {} };

    await expect(requirePool('k7qp4dxm')).rejects.toThrow('the API answered 503 for the pools');
  });
});
