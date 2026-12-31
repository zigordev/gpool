import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { halfBracket } from '../../test/brackets.ts';
import { bensRound, officeRound, officeRounds, playedMatch } from '../../test/picks.ts';
import {
  askers,
  classic,
  family,
  firstMembers,
  office,
  officeStandings,
  ruleSets as readyMade,
  toOffice,
} from '../../test/pools.ts';
import type { Pool, PoolMember } from './pools.ts';
import {
  bracketPicksOf,
  everyMemberOf,
  invitationOf,
  matchOf,
  memberOf,
  membersOf,
  nextAdminOf,
  requestsOf,
  requirePool,
  roundOf,
  roundsOf,
  ruleSets,
  rulesOf,
  signedInPools,
  standingsOf,
} from './pools-api.ts';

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
let pages: unknown[];
let asked: (string | undefined)[];

beforeEach(async () => {
  asked = [];
  answer = { status: 200, body: { items: [office, family] } };
  pages = [];
  server = createServer((request, response) => {
    asked.push(request.url);
    response.writeHead(answer.status, { 'content-type': 'application/json' });
    response.end(JSON.stringify(pages.shift() ?? answer.body));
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

describe('the people of a pool', () => {
  it('are read page by page until none is left', async () => {
    const [ada, ben, ...others] = firstMembers;
    pages = [
      { items: [ada], nextCursor: 'a+b' },
      { items: [ben], nextCursor: 'c' },
      { items: others },
    ];

    expect(await everyMemberOf(office.id)).toEqual(firstMembers);

    const path = `/api/v1/pools/${office.id}/members`;
    expect(asked).toEqual([
      `${path}?limit=100`,
      `${path}?limit=100&cursor=a%2Bb`,
      `${path}?limit=100&cursor=c`,
    ]);
  });

  it('are the first few where a page shows no more', async () => {
    answer = { status: 200, body: { items: firstMembers, nextCursor: 'more' } };

    expect(await membersOf(office.id, 6)).toEqual(firstMembers);
    expect(asked).toEqual([`/api/v1/pools/${office.id}/members?limit=6`]);
  });

  it('are asked for by the admins with those who wait for an answer', async () => {
    answer = { status: 200, body: { items: askers } };

    expect(await requestsOf(office.id)).toEqual(askers);
    expect(asked).toEqual([`/api/v1/pools/${office.id}/requests?limit=100`]);
  });
});

describe('the rules', () => {
  it('are the ready-made sets for a new pool', async () => {
    answer = { status: 200, body: { items: readyMade } };

    expect(await ruleSets()).toEqual(readyMade);
    expect(asked).toEqual(['/api/v1/rule-sets']);
  });

  it('are what a pool keeps, and never made up while the API cannot say', async () => {
    answer = { status: 200, body: classic };
    expect(await rulesOf(office.id)).toEqual(classic);
    expect(asked).toEqual([`/api/v1/pools/${office.id}/rules`]);

    answer = { status: 503, body: {} };
    await expect(rulesOf(office.id)).rejects.toThrow('the API answered 503 for the rules');
  });
});

describe('the standings', () => {
  it('are what the API counts, and never made up while it cannot say', async () => {
    answer = { status: 200, body: officeStandings };
    expect(await standingsOf(office.id)).toEqual(officeStandings);
    expect(asked).toEqual([`/api/v1/pools/${office.id}/standings`]);

    answer = { status: 503, body: {} };
    await expect(standingsOf(office.id)).rejects.toThrow('the API answered 503 for the standings');
  });
});

describe('the rounds of a pool', () => {
  it('are all that the API lists, and never none while it cannot say', async () => {
    answer = { status: 200, body: { items: officeRounds } };
    expect(await roundsOf(office.id)).toEqual(officeRounds);
    expect(asked).toEqual([`/api/v1/pools/${office.id}/rounds`]);

    answer = { status: 503, body: {} };
    await expect(roundsOf(office.id)).rejects.toThrow('the API answered 503 for the rounds');
  });

  it('come one by one with their matches', async () => {
    answer = { status: 200, body: officeRound };
    expect(await roundOf(office.id, officeRound.id)).toEqual(officeRound);
    expect(asked).toEqual([`/api/v1/pools/${office.id}/rounds/${officeRound.id}`]);

    answer = { status: 503, body: {} };
    await expect(roundOf(office.id, officeRound.id)).rejects.toThrow(
      'the API answered 503 for the round'
    );
  });

  it('come with the picks and points of one member when the page is about them', async () => {
    const [, ben] = firstMembers as [PoolMember, PoolMember];
    answer = { status: 200, body: bensRound };

    expect(await roundOf(office.id, bensRound.id, ben.id)).toEqual(bensRound);
    expect(asked).toEqual([`/api/v1/pools/${office.id}/rounds/${bensRound.id}?memberId=${ben.id}`]);
  });
});

describe('the bracket of a person', () => {
  it('comes with the tree and their picks in it, and is never taken for an empty one', async () => {
    answer = { status: 200, body: halfBracket };
    expect(await bracketPicksOf(office.id)).toEqual(halfBracket);
    expect(asked).toEqual([`/api/v1/pools/${office.id}/bracket-picks`]);

    answer = { status: 503, body: {} };
    await expect(bracketPicksOf(office.id)).rejects.toThrow('the API answered 503 for the bracket');
  });
});

describe('one match of a pool', () => {
  it('comes with the picks of everyone', async () => {
    answer = { status: 200, body: playedMatch };

    expect(await matchOf(office.id, playedMatch.id)).toEqual(playedMatch);
    expect(asked).toEqual([`/api/v1/pools/${office.id}/matches/${playedMatch.id}`]);
  });

  it.each([404, 400])('is none when the API answers %i', async (status) => {
    answer = { status, body: {} };

    expect(await matchOf(office.id, 'none')).toBeUndefined();
  });

  it('is never taken for none while the API cannot say', async () => {
    answer = { status: 503, body: {} };

    await expect(matchOf(office.id, playedMatch.id)).rejects.toThrow('the API answered 503');
  });
});

describe('one member of a pool', () => {
  const [ada, ben] = firstMembers as [PoolMember, PoolMember];

  it('is the one with the id', async () => {
    answer = { status: 200, body: ben };

    expect(await memberOf(office.id, ben.id)).toEqual(ben);
    expect(asked).toEqual([`/api/v1/pools/${office.id}/members/${ben.id}`]);
  });

  it.each([404, 400])('is nobody when the API answers %i', async (status) => {
    answer = { status, body: {} };

    expect(await memberOf(office.id, 'nobody')).toBeUndefined();
  });

  it('is never taken for nobody while the API cannot say', async () => {
    answer = { status: 503, body: {} };

    await expect(memberOf(office.id, ben.id)).rejects.toThrow('the API answered 503');
  });

  it.each([
    ['first', [ada, ben]],
    ['second', [ben, ada]],
  ])('is the next admin when the only one leaves, who came %s', async (_when, items) => {
    answer = { status: 200, body: { items } };

    expect(await nextAdminOf(office)).toEqual(ben);
    expect(asked).toEqual([`/api/v1/pools/${office.id}/members?limit=2`]);
  });

  it.each<[string, Partial<Pool>]>([
    ['another admin stays', { adminCount: 2 }],
    ['an ordinary member leaves', { role: 'member' }],
    ['nobody stays', { memberCount: 1 }],
  ])('does not become an admin when %s', async (_when, changes) => {
    expect(await nextAdminOf({ ...office, ...changes })).toBeUndefined();
    expect(asked).toEqual([]);
  });
});

describe('the invitation behind a code', () => {
  it('is what the API shows of its pool', async () => {
    answer = { status: 200, body: { items: [toOffice] } };

    expect(await invitationOf('K7QP4DXM')).toEqual(toOffice);
    expect(asked).toEqual(['/api/v1/invitations?code=K7QP4DXM']);
  });

  it.each([
    ['no pool has the code', { status: 200, body: { items: [] } }],
    ['the API takes it for no code', { status: 400, body: {} }],
  ])('is not found when %s', async (_why, answered) => {
    answer = answered;

    await expect(invitationOf('K7QP4DXM')).rejects.toHaveProperty(
      'digest',
      'NEXT_HTTP_ERROR_FALLBACK;404'
    );
  });
});
