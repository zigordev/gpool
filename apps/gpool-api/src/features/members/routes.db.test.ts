import { expectProblem } from '@zigordev/test/app';
import { eq, sql } from 'drizzle-orm';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { addCup, type Cup } from '../../../test/cup.ts';
import { whileOpen } from '../../../test/locks.ts';
import {
  historyOf,
  idOf,
  type List,
  makePool,
  poolsWithoutAdmin,
  read,
  rolesIn,
} from '../../../test/pools.ts';
import { type Call, keeperEmail, type Method, useSignedInApp } from '../../../test/signed-in.ts';
import { heard, type Stream, useStreams } from '../../../test/streams.ts';
import { eventsOutbox, poolMembers, poolRequests, pools } from '../../db/schema.ts';
import { poolEmailQueue } from '../invitations/mail.ts';
import { leaveEveryPool } from '../pools/leaving.ts';
import { lockPool } from '../pools/lock.ts';
import type { Pool, PoolMember } from '../pools/schemas.ts';
import { mostAdmins } from './schemas.ts';

type Role = PoolMember['role'];
type Headers = Readonly<Record<string, string>>;

const { server, logs, nobody, callWith, headersOf, signIn } = useSignedInApp({
  relayInterval: 3_600_000,
});
const openStream = useStreams(server);
const missing = '0190d4c2-0000-7000-8000-000000000000';
const asked = '0190d4c2-0000-7000-8000-0000000000aa';
let ane: Call;
let maite: Call;
let maitesHeaders: Headers;
let gorka: Call;
let cup: Cup;
let pool: Pool;

beforeAll(async () => {
  ane = await signIn('ane@example.com', 'Ane L.');
  maitesHeaders = await headersOf('maite@example.com', 'Maite R.');
  maite = callWith(maitesHeaders);
  gorka = await signIn('gorka@example.com', 'Gorka P.');
  cup = await addCup(await signIn(keeperEmail));
});

beforeEach(async () => {
  pool = await makePool(ane, cup.season.id);
});

afterEach(async () => {
  await server.app.db.delete(pools);
  await server.app.db.delete(eventsOutbox);
});

function urlOf(memberId: string, poolId = pool.id): string {
  return `/api/v1/pools/${poolId}/members/${memberId}`;
}

async function join(person: Call, role: Role = 'member'): Promise<string> {
  const userId = await idOf(person);
  const [member] = await server.app.db
    .insert(poolMembers)
    .values({ poolId: pool.id, userId, role })
    .returning({ id: poolMembers.id });
  return member?.id as string;
}

async function ask(person: Call): Promise<void> {
  const userId = await idOf(person);
  await server.app.db.insert(poolRequests).values({ id: asked, poolId: pool.id, userId });
}

async function addAdmins(count: number): Promise<void> {
  await server.app.db.execute(sql`
    WITH people AS (
      INSERT INTO users (name, email, email_verified)
      SELECT 'Somebody', 'admin-' || gen_random_uuid() || '@example.com', true
      FROM generate_series(1, ${count})
      RETURNING id
    )
    INSERT INTO pool_members (pool_id, user_id, role)
    SELECT ${pool.id}::uuid, id, 'admin' FROM people
  `);
}

function setRole(person: Call, memberId: string, role: string) {
  return person('PATCH', urlOf(memberId), { role });
}

function remove(person: Call, memberId: string) {
  return person('DELETE', urlOf(memberId));
}

async function poolOf(person: Call): Promise<Pool> {
  return read<Pool>(person, `/api/v1/pools/${pool.id}`);
}

async function newsOf(stream: Stream, count: number): Promise<unknown[]> {
  return (await heard(stream, count)).map((message) => JSON.parse(message));
}

async function newsOfLeaving(person: Call) {
  return [
    { channel: `person:${await idOf(person)}`, changes: [{ type: 'pool.left', id: pool.id }] },
    { channel: `pool:${pool.id}`, changes: [{ type: 'member.left', id: pool.id }] },
  ];
}

function linesOf(event: string) {
  return logs.find(event).filter(({ poolId }) => poolId === pool.id);
}

function whileLocked<Answers extends readonly unknown[]>(
  calls: {
    readonly [Place in keyof Answers]: () => Promise<Answers[Place]>;
  }
): Promise<Answers> {
  return whileOpen(server.app, { before: (tx) => lockPool(tx, eq(pools.id, pool.id)), calls });
}

describe('who reaches a member', () => {
  it.each([
    ['GET', undefined],
    ['PATCH', { role: 'admin' }],
    ['DELETE', undefined],
  ] as const)(
    '%s answers 401 to nobody, and 404 to anyone outside the pool',
    async (method, body) => {
      const url = urlOf(pool.memberId);

      expectProblem(await nobody(method, url, body), { status: 401, code: 'auth.unauthenticated' });
      const outside = expectProblem(await gorka(method, url, body), {
        status: 404,
        code: 'pool.not_found',
      });
      expect(outside.params).toEqual({ poolId: pool.id });
      expectProblem(await ane(method, urlOf('ane'), body), {
        status: 400,
        code: 'request.invalid',
      });
      expect(await rolesIn(ane, pool)).toEqual([['Ane L.', 'admin']]);
    }
  );

  it.each([
    ['GET', undefined],
    ['PATCH', { role: 'admin' }],
    ['DELETE', undefined],
  ] as const)('%s answers 404 for somebody of another pool', async (method, body) => {
    const other = await makePool(maite, cup.season.id, 'Another pool');

    for (const memberId of [other.memberId, missing]) {
      const problem = expectProblem(await ane(method, urlOf(memberId), body), {
        status: 404,
        code: 'pool_member.not_found',
      });
      expect(problem.params).toEqual({ memberId });
    }
    expect(await rolesIn(maite, other)).toEqual([['Maite R.', 'admin']]);
  });
});

describe('GET /api/v1/pools/{poolId}/members/{memberId}', () => {
  it('answers as the list does, to every member', async () => {
    await join(maite);

    for (const person of [ane, maite]) {
      const { items } = await read<List<PoolMember>>(person, `/api/v1/pools/${pool.id}/members`);
      for (const member of items) {
        expect(await read<PoolMember>(person, urlOf(member.id))).toEqual(member);
      }
      const { memberId } = await poolOf(person);
      expect(items.find(({ you }) => you)?.id).toBe(memberId);
    }
  });
});

describe('PATCH /api/v1/pools/{poolId}/members/{memberId}', () => {
  it('names another admin, says so in History and on every open page, and only once', async () => {
    const maites = await join(maite);
    const page = await openStream(maitesHeaders);
    expect(await poolOf(maite)).toMatchObject({
      role: 'member',
      adminCount: 1,
      requestCount: null,
    });

    const response = await setRole(ane, maites, 'admin');

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      id: maites,
      name: 'Maite R.',
      you: false,
      role: 'admin',
      joinedAt: expect.any(String),
    });
    expect(await newsOf(page, 1)).toEqual([
      { channel: `pool:${pool.id}`, changes: [{ type: 'member.updated', id: pool.id }] },
    ]);
    expect(await poolOf(maite)).toMatchObject({ role: 'admin', adminCount: 2, requestCount: 0 });
    expect((await setRole(ane, maites, 'admin')).json()).toEqual(response.json());
    expect(await historyOf(ane, pool)).toEqual([
      { kind: 'admin_named', by: 'Ane L.', about: 'Maite R.' },
      { kind: 'pool_made', by: 'Ane L.', about: null },
    ]);
    expect(linesOf('pool.member_updated')[0]).toMatchObject({ memberId: maites, role: 'admin' });
  });

  it('makes an admin a member again, whoever it was, and lets one stop on their own', async () => {
    const maites = await join(maite, 'admin');

    expect((await setRole(maite, pool.memberId, 'member')).json()).toMatchObject({
      name: 'Ane L.',
      role: 'member',
    });
    expect((await setRole(maite, pool.memberId, 'admin')).statusCode).toBe(200);
    expect((await setRole(maite, maites, 'member')).json()).toMatchObject({
      you: true,
      role: 'member',
    });

    expect(await historyOf(maite, pool)).toEqual([
      { kind: 'admin_stepped_down', by: 'Maite R.', about: null },
      { kind: 'admin_named', by: 'Maite R.', about: 'Ane L.' },
      { kind: 'admin_revoked', by: 'Maite R.', about: 'Ane L.' },
      { kind: 'pool_made', by: 'Ane L.', about: null },
    ]);
  });

  it('keeps the last admin, and takes ten at most', async () => {
    const maites = await join(maite);

    expectProblem(await setRole(ane, pool.memberId, 'member'), {
      status: 409,
      code: 'pool.last_admin',
    });
    await addAdmins(mostAdmins - 1);
    const full = expectProblem(await setRole(ane, maites, 'admin'), {
      status: 409,
      code: 'pool.too_many_admins',
    });
    expect(full.params).toEqual({ most: 10 });
    expect((await setRole(ane, pool.memberId, 'admin')).statusCode).toBe(200);
    expect(await poolOf(maite)).toMatchObject({ role: 'member', adminCount: 10 });
    expect(await historyOf(ane, pool)).toHaveLength(1);
  });

  it('is for admins only, and takes one of two roles and nothing else', async () => {
    const maites = await join(maite);

    for (const memberId of [maites, pool.memberId]) {
      expectProblem(await setRole(maite, memberId, 'admin'), {
        status: 403,
        code: 'auth.forbidden',
      });
    }
    const wrong = await ane('PATCH', urlOf(maites), { role: 'owner', name: 'Boss' });
    expect(
      expectProblem(wrong, { status: 400, code: 'request.invalid' }).params.errors
    ).toMatchObject([{ pointer: '/role' }, { pointer: '/name' }]);
    expectProblem(await ane('PATCH', urlOf(maites), {}), { status: 400, code: 'request.invalid' });
    expect(await rolesIn(ane, pool)).toEqual([
      ['Ane L.', 'admin'],
      ['Maite R.', 'member'],
    ]);
  });
});

describe('DELETE /api/v1/pools/{poolId}/members/{memberId}', () => {
  it('takes somebody out at once, and tells their open pages', async () => {
    const maites = await join(maite);
    const page = await openStream(maitesHeaders);

    const response = await remove(ane, maites);

    expect(response.statusCode).toBe(204);
    expect(response.body).toBe('');
    expect(await newsOf(page, 2)).toEqual(await newsOfLeaving(maite));
    expectProblem(await maite('GET', `/api/v1/pools/${pool.id}`), {
      status: 404,
      code: 'pool.not_found',
    });
    expect((await historyOf(ane, pool))[0]).toEqual({
      kind: 'member_removed',
      by: 'Ane L.',
      about: 'Maite R.',
    });
    expect(linesOf('pool.member_removed')).toEqual([expect.objectContaining({ memberId: maites })]);
    expectProblem(await remove(ane, maites), { status: 404, code: 'pool_member.not_found' });
  });

  it('reaches a page of theirs too whose stream opens late, and no longer hears the pool', async () => {
    const maites = await join(maite);
    const drawnAt = Date.now();
    const inTime = await openStream(maitesHeaders);
    await remove(ane, maites);
    await heard(inTime, 2);

    const late = await openStream(maitesHeaders, drawnAt);
    await makePool(maite, cup.season.id);
    await heard(late, 1);

    expect(late.events()).toEqual(['resync', 'change']);
  });

  it('leaves the invite link open to them', async () => {
    const maites = await join(maite);
    await remove(ane, maites);

    const back = await maite('POST', '/api/v1/invitations/acceptances', { code: pool.inviteCode });

    expect(back.statusCode).toBe(200);
    expect((await poolOf(maite)).memberId).not.toBe(maites);
  });

  it('takes out an admin too, and nobody at the word of a member', async () => {
    const maites = await join(maite, 'admin');
    const gorkas = await join(gorka);

    for (const memberId of [maites, pool.memberId]) {
      expectProblem(await remove(gorka, memberId), { status: 403, code: 'auth.forbidden' });
    }
    expect((await remove(maite, pool.memberId)).statusCode).toBe(204);
    expect(await rolesIn(maite, pool)).toEqual([
      ['Maite R.', 'admin'],
      ['Gorka P.', 'member'],
    ]);
    expect((await remove(maite, gorkas)).statusCode).toBe(204);
  });
});

describe('leaving a pool', () => {
  it('takes the person out, and nothing else changes while an admin stays', async () => {
    const maites = await join(maite);
    const page = await openStream(maitesHeaders);

    expect((await remove(maite, maites)).statusCode).toBe(204);

    expect(await newsOf(page, 2)).toEqual(await newsOfLeaving(maite));
    expect(await rolesIn(ane, pool)).toEqual([['Ane L.', 'admin']]);
    expect((await historyOf(ane, pool))[0]).toEqual({
      kind: 'member_left',
      by: 'Maite R.',
      about: null,
    });
    expect(linesOf('pool.member_left')).toHaveLength(1);
    expect(linesOf('pool.admin_passed_on')).toEqual([]);
  });

  it('passes the pool on when the only admin goes', async () => {
    await join(maite);
    await join(gorka);

    expect((await remove(ane, pool.memberId)).statusCode).toBe(204);

    expect(await rolesIn(gorka, pool)).toEqual([
      ['Maite R.', 'admin'],
      ['Gorka P.', 'member'],
    ]);
    expect((await historyOf(gorka, pool)).slice(0, 2)).toEqual([
      { kind: 'admin_passed_on', by: null, about: 'Maite R.' },
      { kind: 'member_left', by: 'Ane L.', about: null },
    ]);
    expect(linesOf('pool.admin_passed_on')).toHaveLength(1);
  });

  it('takes the pool along when nobody is left, and says no to whoever asks', async () => {
    const { db } = server.app;
    await ask(gorka);

    expect((await remove(ane, pool.memberId)).statusCode).toBe(204);

    expect(await db.$count(pools)).toBe(0);
    expect(await db.select({ value: eventsOutbox.value }).from(eventsOutbox)).toMatchObject([
      { value: { data: { to: { email: 'gorka@example.com' }, tags: { template: 'declined' } } } },
    ]);
    expect(linesOf('pool.deleted')).toHaveLength(1);
  });
});

describe('two people who act at the same moment', () => {
  it('cannot remove each other, so an admin stays', async () => {
    const maites = await join(maite, 'admin');

    const [first, second] = await whileLocked([
      () => remove(ane, maites),
      () => remove(maite, pool.memberId),
    ]);

    expect(first.statusCode).toBe(204);
    expectProblem(second, { status: 404, code: 'pool.not_found' });
    expect(await rolesIn(ane, pool)).toEqual([['Ane L.', 'admin']]);
  });

  it('cannot take the role from each other', async () => {
    const maites = await join(maite, 'admin');

    const [first, second] = await whileLocked([
      () => setRole(ane, maites, 'member'),
      () => setRole(maite, pool.memberId, 'member'),
    ]);

    expect(first.statusCode).toBe(200);
    expectProblem(second, { status: 403, code: 'auth.forbidden' });
    expect(await poolsWithoutAdmin(server.app)).toBe(0);
  });

  it('cannot both stop being the admin', async () => {
    const maites = await join(maite, 'admin');

    const [first, second] = await whileLocked([
      () => setRole(ane, pool.memberId, 'member'),
      () => setRole(maite, maites, 'member'),
    ]);

    expect(first.statusCode).toBe(200);
    expectProblem(second, { status: 409, code: 'pool.last_admin' });
    expect(await poolsWithoutAdmin(server.app)).toBe(0);
  });

  it('cannot make eleven admins', async () => {
    const maites = await join(maite);
    const gorkas = await join(gorka);
    await addAdmins(mostAdmins - 2);

    const [first, second] = await whileLocked([
      () => setRole(ane, maites, 'admin'),
      () => setRole(ane, gorkas, 'admin'),
    ]);

    expect(first.statusCode).toBe(200);
    expectProblem(second, { status: 409, code: 'pool.too_many_admins' });
  });

  it('leave a pool with an admin when one goes while the other hands the role over', async () => {
    const maites = await join(maite, 'admin');
    await join(gorka);

    const [left, stopped] = await whileLocked([
      () => remove(ane, pool.memberId),
      () => setRole(maite, maites, 'member'),
    ]);

    expect(left.statusCode).toBe(204);
    expectProblem(stopped, { status: 409, code: 'pool.last_admin' });
    expect(await poolsWithoutAdmin(server.app)).toBe(0);
  });

  it('leave no pool behind when the last two go', async () => {
    const maites = await join(maite);

    const answers = await whileLocked([
      () => remove(ane, pool.memberId),
      () => remove(maite, maites),
    ]);

    expect(answers.map(({ statusCode }) => statusCode)).toEqual([204, 204]);
    expect(await server.app.db.$count(pools)).toBe(0);
  });

  it('take somebody out while that account goes', async () => {
    const { db } = server.app;
    const maites = await join(maite);
    const userId = await idOf(maite);
    const queue = poolEmailQueue({
      app: 'gpool-api',
      topic: 'notifications.requests.gpool-api',
      site: 'http://gpool.localhost',
    });

    const [removed, left] = await whileLocked([
      () => remove(ane, maites),
      () => leaveEveryPool(db, userId, queue),
    ]);

    expect(removed.statusCode).toBe(204);
    expect(left).toEqual([]);
    expect((await historyOf(ane, pool)).map(({ kind }) => kind)).toEqual([
      'member_removed',
      'pool_made',
    ]);
  });
});

describe('an admin who is not one any more by the time their turn comes', () => {
  const acts: readonly (readonly [Method, string, unknown])[] = [
    ['PATCH', '', { joining: 'after_approval' }],
    ['POST', '/invitations', undefined],
    ['POST', '/members', { requestId: asked }],
    ['DELETE', `/requests/${asked}`, undefined],
    ['PUT', '/rules', { matchScores: { exactScore: 7, goalDifference: 2, outcome: 1 } }],
  ];

  it.each(acts)('%s /pools/{poolId}%s changes nothing', async (method, page, body) => {
    const maites = await join(maite, 'admin');
    await ask(gorka);
    const before = await poolOf(ane);
    const act = () => maite(method, `/api/v1/pools/${pool.id}${page}`, body);

    const [, demoted] = await whileLocked([() => setRole(ane, maites, 'member'), act]);
    await setRole(ane, maites, 'admin');
    const [, removed] = await whileLocked([() => remove(ane, maites), act]);

    expectProblem(demoted, { status: 403, code: 'auth.forbidden' });
    expectProblem(removed, { status: 404, code: 'pool.not_found' });
    expect(await poolOf(ane)).toEqual({ ...before, memberCount: 1, adminCount: 1 });
    expect((await historyOf(ane, pool)).map(({ kind }) => kind)).toEqual([
      'member_removed',
      'admin_named',
      'admin_revoked',
      'pool_made',
    ]);
    expect(await server.app.db.$count(eventsOutbox)).toBe(0);
  });

  it('finds no pool when it went with them', async () => {
    const [left, late] = await whileLocked([
      () => remove(ane, pool.memberId),
      () => ane('POST', `/api/v1/pools/${pool.id}/invitations`),
    ]);

    expect(left.statusCode).toBe(204);
    expectProblem(late, { status: 404, code: 'pool.not_found' });
  });
});

describe('the logs', () => {
  it('hold ids only: no name, no address and no invite code', async () => {
    const maites = await join(maite);
    const gorkas = await join(gorka);

    await setRole(ane, maites, 'admin');
    await remove(maite, gorkas);
    await setRole(maite, maites, 'member');
    await remove(ane, pool.memberId);
    await remove(maite, maites);

    expect(
      [
        'pool.member_updated',
        'pool.member_removed',
        'pool.member_left',
        'pool.admin_passed_on',
        'pool.deleted',
      ].map((event) => linesOf(event).length)
    ).toEqual([2, 1, 2, 1, 1]);
    const lines = JSON.stringify(logs.lines);
    expect(lines).not.toMatch(/Ane L|Maite|Gorka|@example/i);
    expect(lines).not.toContain(pool.inviteCode);
  });
});
