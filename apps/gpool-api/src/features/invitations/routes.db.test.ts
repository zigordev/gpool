import { expectProblem } from '@zigordev/test/app';
import { and, eq, sql } from 'drizzle-orm';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { addCup, type Cup } from '../../../test/cup.ts';
import { idOf, type List, makePool, read } from '../../../test/pools.ts';
import { type Call, keeperEmail, type Method, useSignedInApp } from '../../../test/signed-in.ts';
import { heard, useStreams } from '../../../test/streams.ts';
import { eventsOutbox, poolMembers, poolRequests, pools } from '../../db/schema.ts';
import { leaveEveryPool } from '../pools/repository.ts';
import type { Pool, PoolChange, PoolMember } from '../pools/schemas.ts';
import type { Invitation, PoolRequest } from './schemas.ts';

interface SentEmail {
  readonly to: { readonly email: string; readonly name?: string };
  readonly subject: string;
  readonly html: string;
  readonly text: string;
  readonly tags: { readonly template: string; readonly locale: string };
}

const { server, logs, nobody, callWith, headersOf, signIn } = useSignedInApp({
  relayInterval: 3_600_000,
});
const openStream = useStreams(server);
const missing = '0190d4c2-0000-7000-8000-000000000000';
let ane: Call;
let maite: Call;
let gorka: Call;
let cup: Cup;
let pool: Pool;

beforeAll(async () => {
  ane = await signIn('ane@example.com', 'Ane L.');
  maite = await signIn('maite@example.com', 'Maite R.');
  gorka = callWith({
    ...(await headersOf('gorka@example.com', 'Gorka P.')),
    'accept-language': 'es',
  });
  cup = await addCup(await signIn(keeperEmail));
});

beforeEach(async () => {
  pool = await makePool(ane, cup.season.id);
});

afterEach(async () => {
  await server.app.db.delete(pools);
  await server.app.db.delete(eventsOutbox);
});

function lookUp(person: Call, code: string) {
  return person('GET', `/api/v1/invitations?code=${encodeURIComponent(code)}`);
}

async function invitation(person: Call, code = pool.inviteCode): Promise<Invitation> {
  const response = await lookUp(person, code);
  expect(response.statusCode).toBe(200);
  const { items } = response.json() as List<Invitation>;
  expect(items).toHaveLength(1);
  return items[0] as Invitation;
}

function accept(person: Call, code = pool.inviteCode) {
  return person('POST', '/api/v1/invitations/acceptances', { code });
}

async function accepted(person: Call): Promise<Invitation> {
  const response = await accept(person);
  expect(response.statusCode).toBe(200);
  return response.json() as Invitation;
}

async function letAdminsDecide(poolId = pool.id): Promise<void> {
  const response = await ane('PATCH', `/api/v1/pools/${poolId}`, { joining: 'after_approval' });
  expect(response.statusCode).toBe(200);
}

function linesOf(event: string) {
  return logs.find(event).filter(({ poolId }) => poolId === pool.id);
}

async function requestsOf(poolId = pool.id): Promise<PoolRequest[]> {
  return (await read<List<PoolRequest>>(ane, `/api/v1/pools/${poolId}/requests`)).items;
}

async function historyOf(person: Call): Promise<Pick<PoolChange, 'kind' | 'by' | 'about'>[]> {
  const { items } = await read<List<PoolChange>>(person, `/api/v1/pools/${pool.id}/changes`);
  return items.map(({ kind, by, about }) => ({ kind, by, about }));
}

async function emails(template: string): Promise<SentEmail[]> {
  const rows = await server.app.db.select({ value: eventsOutbox.value }).from(eventsOutbox);
  return rows
    .map(({ value }) => (value as { readonly data: SentEmail }).data)
    .filter(({ tags }) => tags.template === template);
}

async function fill(members: number, requests = 0): Promise<void> {
  await server.app.db.execute(sql`
    WITH people AS (
      INSERT INTO users (name, email, email_verified)
      SELECT 'Somebody', 'crowd-' || gen_random_uuid() || '@example.com', true
      FROM generate_series(1, ${members + requests})
      RETURNING id
    ), numbered AS (SELECT id, row_number() OVER () AS place FROM people),
    joined AS (
      INSERT INTO pool_members (pool_id, user_id, role)
      SELECT ${pool.id}::uuid, id, 'member' FROM numbered WHERE place <= ${members}
    )
    INSERT INTO pool_requests (pool_id, user_id)
    SELECT ${pool.id}::uuid, id FROM numbered WHERE place > ${members}
  `);
}

describe('who may invite, decide and see who asks', () => {
  const adminRoutes: readonly (readonly [Method, string, unknown])[] = [
    ['PATCH', '', { joining: 'after_approval' }],
    ['POST', '/invitations', undefined],
    ['GET', '/requests', undefined],
    ['POST', '/members', { requestId: missing }],
    ['DELETE', `/requests/${missing}`, undefined],
  ];

  it.each(adminRoutes)(
    '%s /pools/{poolId}%s is for its admins only',
    async (method, page, body) => {
      await accepted(maite);
      const url = `/api/v1/pools/${pool.id}${page}`;

      expectProblem(await nobody(method, url, body), { status: 401, code: 'auth.unauthenticated' });
      expectProblem(await maite(method, url, body), { status: 403, code: 'auth.forbidden' });
      expectProblem(await gorka(method, url, body), { status: 404, code: 'pool.not_found' });
      expect(await historyOf(ane)).toHaveLength(2);
      expect((await read<Pool>(ane, `/api/v1/pools/${pool.id}`)).inviteCode).toBe(pool.inviteCode);
    }
  );

  it('nobody joins without an account', async () => {
    expectProblem(await accept(nobody), { status: 401, code: 'auth.unauthenticated' });
  });
});

describe('GET /api/v1/invitations', () => {
  it('shows the pool to somebody without an account, and no id and no address', async () => {
    const response = await lookUp(nobody, pool.inviteCode);

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      items: [
        {
          name: 'Office pool',
          season: { id: cup.season.id, name: '2028', competition: cup.season.competition },
          memberCount: 1,
          joining: 'at_once',
          admins: ['Ane L.'],
          full: false,
          standing: 'new',
          shortId: null,
        },
      ],
    });
    expect(response.body).not.toContain(pool.id);
    expect(response.body).not.toContain('example.com');
  });

  it('takes the code as people type it', async () => {
    const code = pool.inviteCode.toUpperCase();

    for (const typed of [
      `${code.slice(0, 4)}-${code.slice(4)}`,
      ` ${code.slice(0, 4)} ${code.slice(4)} `,
    ]) {
      expect(await invitation(nobody, typed)).toMatchObject({ name: 'Office pool' });
    }
  });

  it('says what the person who asks is to the pool, and its address to a member only', async () => {
    await letAdminsDecide();
    await accepted(gorka);

    expect(await invitation(ane)).toMatchObject({ standing: 'member', shortId: pool.shortId });
    expect(await invitation(gorka)).toMatchObject({ standing: 'asked', shortId: null });
    expect(await invitation(maite)).toMatchObject({ standing: 'new', shortId: null });
  });

  it('names three admins at most, whoever came first at the top', async () => {
    await fill(4);
    await server.app.db
      .update(poolMembers)
      .set({ role: 'admin' })
      .where(eq(poolMembers.poolId, pool.id));

    expect((await invitation(nobody)).admins).toEqual(['Ane L.', 'Somebody', 'Somebody']);
  });

  it('finds nothing for a code of no pool, and answers 400 without one and to one that is too long', async () => {
    for (const code of ['22222222', '-']) {
      const response = await lookUp(nobody, code);
      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ items: [] });
    }
    for (const query of ['', '?code=', `?code=${'2'.repeat(41)}`]) {
      const response = await nobody('GET', `/api/v1/invitations${query}`);
      expectProblem(response, { status: 400, code: 'request.invalid' });
    }
  });
});

describe('guessing codes', () => {
  it('ends after 300 tries a minute from one address, and nobody else notices', async () => {
    const guesser = callWith({ 'x-forwarded-for': '10.9.0.1' });
    for (let tries = 0; tries < 300; tries += 1) {
      expect((await lookUp(guesser, '22222222')).statusCode).toBe(200);
    }

    const stopped = await lookUp(guesser, pool.inviteCode);

    expectProblem(stopped, { status: 429, code: 'request.rate_limited' });
    expect(stopped.body).not.toContain('Office pool');
    expect(await invitation(nobody)).toMatchObject({ name: 'Office pool' });
  });
});

describe('joining at once', () => {
  it('makes the person a member, says so in History, and changes nothing the second time', async () => {
    const first = await accepted(maite);
    const second = await accepted(maite);

    expect(first).toMatchObject({ standing: 'member', shortId: pool.shortId, memberCount: 2 });
    expect(second).toEqual(first);
    expect(await read<Pool>(maite, `/api/v1/pools/${pool.id}`)).toMatchObject({
      id: pool.id,
      memberCount: 2,
      inviteCode: pool.inviteCode,
      requestCount: null,
      role: 'member',
    });
    expect(await historyOf(maite)).toEqual([
      { kind: 'member_joined', by: 'Maite R.', about: null },
      { kind: 'pool_made', by: 'Ane L.', about: null },
    ]);
    expect(await emails('join-request')).toEqual([]);
    expect(linesOf('pool.member_joined')).toHaveLength(1);
  });

  it('takes along the request of somebody who asked before the pool opened up', async () => {
    await letAdminsDecide();
    await accepted(gorka);
    await ane('PATCH', `/api/v1/pools/${pool.id}`, { joining: 'at_once' });

    expect(await invitation(gorka)).toMatchObject({ standing: 'asked', joining: 'at_once' });
    expect(await accepted(gorka)).toMatchObject({ standing: 'member', memberCount: 2 });
    expect(await requestsOf()).toEqual([]);
  });

  it('answers 404 to a code of no pool, and 400 without one', async () => {
    const unknown = await accept(maite, '22222222');
    const none = await maite('POST', '/api/v1/invitations/acceptances', {});

    expect(expectProblem(unknown, { status: 404, code: 'invitation.not_found' }).params).toEqual(
      {}
    );
    expectProblem(none, { status: 400, code: 'request.invalid' });
  });

  it('stops somebody who tries thirty times in ten minutes', async () => {
    const eager = await signIn('eager@example.com');
    for (let tries = 0; tries < 30; tries += 1) {
      expect((await accept(eager)).statusCode).toBe(200);
    }

    const stopped = await accept(eager);

    expectProblem(stopped, { status: 429, code: 'request.rate_limited' });
    expect(stopped.headers['retry-after']).toMatch(/^\d+$/);
  });
});

describe('the room in a pool', () => {
  it('ends at 200 people, the ones who ask included', async () => {
    await fill(150, 48);
    await accepted(maite);

    expect(await invitation(gorka)).toMatchObject({ memberCount: 152, full: true });
    expect(await invitation(maite)).toMatchObject({ full: false });
    const problem = expectProblem(await accept(gorka), { status: 409, code: 'pool.full' });
    expect(problem.params).toEqual({ most: 200 });
    expect(await server.app.db.$count(poolMembers, eq(poolMembers.poolId, pool.id))).toBe(152);
  });

  it('gives its last place to one of two who come at the same moment', async () => {
    await fill(198);

    const answers = await Promise.all([accept(maite), accept(gorka)]);

    expect(answers.map(({ statusCode }) => statusCode).sort()).toEqual([200, 409]);
    expect(await server.app.db.$count(poolMembers, eq(poolMembers.poolId, pool.id))).toBe(200);
  });

  it('keeps the place of somebody who asked, also when the pool opens up', async () => {
    await letAdminsDecide();
    await accepted(gorka);
    await fill(198);
    expect((await accept(maite)).statusCode).toBe(409);
    await ane('PATCH', `/api/v1/pools/${pool.id}`, { joining: 'at_once' });

    expect(await accepted(gorka)).toMatchObject({ standing: 'member', memberCount: 200 });
  });

  it('is no use to a person who is in 50 pools, or asks to be', async () => {
    const userId = await idOf(maite);
    await server.app.db.execute(sql`
      WITH made AS (
        INSERT INTO pools (short_id, name, season_id)
        SELECT 'full-' || number, 'Pool ' || number, ${cup.season.id}::uuid
        FROM generate_series(1, 50) AS number
        RETURNING id, name
      ), joined AS (
        INSERT INTO pool_members (pool_id, user_id, role)
        SELECT id, ${userId}::uuid, 'member' FROM made WHERE name <> 'Pool 50'
      )
      INSERT INTO pool_requests (pool_id, user_id)
      SELECT id, ${userId}::uuid FROM made WHERE name = 'Pool 50'
    `);

    const problem = expectProblem(await accept(maite), { status: 409, code: 'pool.too_many' });

    expect(problem.params).toEqual({ most: 50 });
    const another = await maite('POST', '/api/v1/pools', {
      name: 'One more',
      seasonId: cup.season.id,
    });
    expectProblem(another, { status: 409, code: 'pool.too_many' });
  });
});

describe('asking to join', () => {
  beforeEach(async () => {
    await letAdminsDecide();
  });

  it('puts the person on the list of the admins, and sends each of them one email', async () => {
    const first = await accepted(gorka);
    const second = await accepted(gorka);

    expect(first).toMatchObject({ standing: 'asked', shortId: null, memberCount: 1 });
    expect(second).toEqual(first);
    expect(await requestsOf()).toEqual([
      { id: expect.any(String), name: 'Gorka P.', createdAt: expect.stringMatching(/Z$/) },
    ]);
    expect(await read<Pool>(ane, `/api/v1/pools/${pool.id}`)).toMatchObject({ requestCount: 1 });
    expect((await gorka('GET', `/api/v1/pools/${pool.id}`)).statusCode).toBe(404);
    expect(await historyOf(ane)).toHaveLength(2);
    const [email, ...others] = await emails('join-request');
    expect(others).toEqual([]);
    expect(email).toMatchObject({
      to: { email: 'ane@example.com', name: 'Ane L.' },
      subject: 'Someone asks to join your pool',
      tags: { template: 'join-request', locale: 'en' },
    });
    expect(email?.text).toContain('Gorka P. asks to join Office pool');
    expect(email?.text).toContain(`http://gpool.localhost/p/${pool.shortId}/members`);
    expect(linesOf('pool.join_requested')).toHaveLength(1);
    expect(JSON.stringify(logs.lines)).not.toMatch(/Gorka|gorka@|ane@/);
  });

  it('writes to an admin in the language of their page, and once a day for one person', async () => {
    const jon = callWith({
      ...(await headersOf('jon@example.com', 'Jon E.')),
      'accept-language': 'es',
    });
    const porra = await makePool(jon, cup.season.id, 'Porra de casa');
    await jon('PATCH', `/api/v1/pools/${porra.id}`, { joining: 'after_approval' });

    await accept(maite, porra.inviteCode);
    const [request] = (await read<List<PoolRequest>>(jon, `/api/v1/pools/${porra.id}/requests`))
      .items;
    await jon('DELETE', `/api/v1/pools/${porra.id}/requests/${request?.id}`);
    await accept(maite, porra.inviteCode);

    const rows = await server.app.db.select({ value: eventsOutbox.value }).from(eventsOutbox);
    const asked = rows
      .map(({ value }) => value as { readonly id: string; readonly data: SentEmail })
      .filter(({ data }) => data.tags.template === 'join-request');
    expect(asked).toHaveLength(2);
    expect(new Set(asked.map(({ id }) => id)).size).toBe(1);
    expect(asked[0]?.data.subject).toBe('Alguien pide entrar en tu porra');
    expect(asked[0]?.data.text).toContain('Maite R. pide entrar en Porra de casa');
    expect(asked[0]?.data.text).toContain(`http://gpool.localhost/es/p/${porra.shortId}/members`);
  });

  it('lists whoever has waited longest at the top, a page at a time', async () => {
    await accepted(gorka);
    await accepted(maite);
    const url = `/api/v1/pools/${pool.id}/requests?limit=1`;

    const page = await read<List<PoolRequest>>(ane, url);
    const rest = await read<List<PoolRequest>>(ane, `${url}&cursor=${page.nextCursor}`);

    expect(page.items.map(({ name }) => name)).toEqual(['Gorka P.']);
    expect(rest.items.map(({ name }) => name)).toEqual(['Maite R.']);
    expect(rest.nextCursor).toBeUndefined();
  });
});

describe('letting somebody in', () => {
  beforeEach(async () => {
    await letAdminsDecide();
    await accepted(gorka);
  });

  it('makes them a member, writes to them in their language, and says so in History', async () => {
    const [request] = await requestsOf();
    const response = await ane('POST', `/api/v1/pools/${pool.id}/members`, {
      requestId: request?.id,
    });

    expect(response.statusCode).toBe(201);
    const member = response.json() as PoolMember;
    expect(member).toEqual({
      id: expect.any(String),
      name: 'Gorka P.',
      you: false,
      role: 'member',
      joinedAt: expect.stringMatching(/Z$/),
    });
    expect(response.headers.location).toBe(`/api/v1/pools/${pool.id}/members/${member.id}`);
    expect(await requestsOf()).toEqual([]);
    expect(await invitation(gorka)).toMatchObject({ standing: 'member', shortId: pool.shortId });
    expect((await historyOf(gorka))[0]).toEqual({
      kind: 'member_let_in',
      by: 'Ane L.',
      about: 'Gorka P.',
    });
    const [email] = await emails('let-in');
    expect(email).toMatchObject({
      to: { email: 'gorka@example.com', name: 'Gorka P.' },
      subject: 'Ya estás en la porra',
      tags: { template: 'let-in', locale: 'es' },
    });
    expect(email?.text).toContain('Ane L. te ha dejado entrar');
    expect(email?.text).toContain(`http://gpool.localhost/es/p/${pool.shortId}`);
    expect(linesOf('pool.member_let_in')).toEqual([
      expect.objectContaining({ memberId: member.id }),
    ]);
  });

  it('happens once, also when two admins press the button at the same moment', async () => {
    const [request] = await requestsOf();
    const body = { requestId: request?.id };

    const answers = await Promise.all([
      ane('POST', `/api/v1/pools/${pool.id}/members`, body),
      ane('POST', `/api/v1/pools/${pool.id}/members`, body),
    ]);

    expect(answers.map(({ statusCode }) => statusCode).sort()).toEqual([201, 404]);
    expect(await emails('let-in')).toHaveLength(1);
    expect(await server.app.db.$count(poolMembers, eq(poolMembers.poolId, pool.id))).toBe(2);
  });

  it('answers 404 to the request of another pool, and 400 to a wrong body', async () => {
    const [request] = await requestsOf();
    const other = await makePool(ane, cup.season.id, 'Family');

    const elsewhere = await ane('POST', `/api/v1/pools/${other.id}/members`, {
      requestId: request?.id,
    });
    const wrong = await ane('POST', `/api/v1/pools/${pool.id}/members`, { requestId: 'gorka' });

    const problem = expectProblem(elsewhere, { status: 404, code: 'pool_request.not_found' });
    expect(problem.params).toEqual({ requestId: request?.id });
    expectProblem(wrong, { status: 400, code: 'request.invalid' });
    expect(await requestsOf()).toHaveLength(1);
  });
});

describe('declining somebody', () => {
  it('takes the request away with an email that names no admin, and lets them ask again', async () => {
    await letAdminsDecide();
    await accepted(gorka);
    const [request] = await requestsOf();
    const url = `/api/v1/pools/${pool.id}/requests/${request?.id}`;

    const declined = await ane('DELETE', url);
    const again = await ane('DELETE', url);

    expect(declined.statusCode).toBe(204);
    expectProblem(again, { status: 404, code: 'pool_request.not_found' });
    expect(await requestsOf()).toEqual([]);
    expect(await historyOf(ane)).toHaveLength(2);
    const sent = await emails('declined');
    expect(sent).toMatchObject([
      {
        to: { email: 'gorka@example.com' },
        subject: 'Tu petición para entrar en una porra',
        tags: { template: 'declined', locale: 'es' },
      },
    ]);
    expect(sent[0]?.text).toContain('Esta vez no entras en Office pool');
    expect(sent[0]?.html).not.toContain('Ane L.');
    expect(await invitation(gorka)).toMatchObject({ standing: 'new' });
    expect(await accepted(gorka)).toMatchObject({ standing: 'asked' });
  });
});

describe('PATCH /api/v1/pools/{poolId}', () => {
  it('changes how people join, with a line in History for each change', async () => {
    const url = `/api/v1/pools/${pool.id}`;
    const changed = await ane('PATCH', url, { joining: 'after_approval' });
    await ane('PATCH', url, { joining: 'after_approval' });
    await ane('PATCH', url, { joining: 'at_once' });

    expect(changed.json()).toEqual({
      ...pool,
      joining: 'after_approval',
      updatedAt: expect.stringMatching(/Z$/),
    });
    expect(await historyOf(ane)).toEqual([
      { kind: 'joining_at_once', by: 'Ane L.', about: null },
      { kind: 'joining_after_approval', by: 'Ane L.', about: null },
      { kind: 'pool_made', by: 'Ane L.', about: null },
    ]);
  });

  it('answers 400 to a way that is not there, and to nothing', async () => {
    for (const body of [{ joining: 'never' }, {}, { joining: 'at_once', name: 'Other' }]) {
      expectProblem(await ane('PATCH', `/api/v1/pools/${pool.id}`, body), {
        status: 400,
        code: 'request.invalid',
      });
    }
  });
});

describe('POST /api/v1/pools/{poolId}/invitations', () => {
  it('makes a new link, stops the one of before, and says so in History', async () => {
    const response = await ane('POST', `/api/v1/pools/${pool.id}/invitations`);

    expect(response.statusCode).toBe(201);
    const { code } = response.json() as { code: string };
    expect(code).toMatch(/^[2-9b-z]{8}$/);
    expect(code).not.toBe(pool.inviteCode);
    expect(response.headers.location).toBe(`/api/v1/invitations?code=${code}`);
    expect((await read<Pool>(ane, `/api/v1/pools/${pool.id}`)).inviteCode).toBe(code);
    expect(await invitation(nobody, code)).toMatchObject({ name: 'Office pool' });
    expectProblem(await accept(maite), { status: 404, code: 'invitation.not_found' });
    expect((await historyOf(ane))[0]).toEqual({ kind: 'link_replaced', by: 'Ane L.', about: null });
  });
});

describe('the live updates of a pool', () => {
  it('reach every member when somebody joins, and only the admins when somebody asks', async () => {
    await accepted(maite);
    const admin = await openStream(await headersOf('lore@example.com', 'Lore I.'));
    const lore = callWith(await headersOf('lore2@example.com', 'Lore I.'));
    expect(admin.status).toBe(200);
    const house = await makePool(lore, cup.season.id, 'House');
    const adminHeaders = await headersOf('lore2@example.com', 'Lore I.');
    const memberHeaders = await headersOf('nerea@example.com', 'Nerea B.');
    await accept(callWith(memberHeaders), house.inviteCode);
    await lore('PATCH', `/api/v1/pools/${house.id}`, { joining: 'after_approval' });
    const [ofAdmin, ofMember] = [await openStream(adminHeaders), await openStream(memberHeaders)];

    await accept(gorka, house.inviteCode);
    const [asked] = await heard(ofAdmin, 1);

    expect(JSON.parse(asked as string)).toEqual({
      channel: `person:${await idOf(lore)}`,
      changes: [{ type: 'request.created', id: house.id }],
    });
    expect(ofMember.news()).toEqual([]);
    const [request] = (await read<List<PoolRequest>>(lore, `/api/v1/pools/${house.id}/requests`))
      .items;
    await lore('POST', `/api/v1/pools/${house.id}/members`, { requestId: request?.id });
    const [joined] = await heard(ofMember, 1);
    expect(JSON.parse(joined as string)).toEqual({
      channel: `pool:${house.id}`,
      changes: [{ type: 'member.joined', id: house.id }],
    });
    expect(admin.news()).toEqual([]);
  });
});

describe('the pools of an account that goes', () => {
  it('pass on to whoever has been there longest when the last admin goes', async () => {
    await accepted(maite);
    await accepted(gorka);
    const alone = await makePool(ane, cup.season.id, 'Alone');

    const left = await leaveEveryPool(server.app.db, await idOf(ane));

    expect(left).toEqual({ deleted: [alone.id], passedOn: [pool.id] });
    const { items } = await read<List<PoolMember>>(maite, `/api/v1/pools/${pool.id}/members`);
    expect(items.map(({ name, role }) => [name, role])).toEqual([
      ['Maite R.', 'admin'],
      ['Gorka P.', 'member'],
    ]);
    expect((await historyOf(maite))[0]).toEqual({
      kind: 'admin_passed_on',
      by: null,
      about: 'Maite R.',
    });
  });

  it('stay as they are with another admin, and lose a request of the person', async () => {
    await accepted(maite);
    await server.app.db
      .update(poolMembers)
      .set({ role: 'admin' })
      .where(and(eq(poolMembers.poolId, pool.id), eq(poolMembers.userId, await idOf(maite))));
    await letAdminsDecide();
    await accepted(gorka);

    expect(await leaveEveryPool(server.app.db, await idOf(gorka))).toEqual({
      deleted: [],
      passedOn: [],
    });
    expect(await server.app.db.$count(poolRequests)).toBe(0);
    expect(await leaveEveryPool(server.app.db, await idOf(ane))).toEqual({
      deleted: [],
      passedOn: [],
    });
    expect((await historyOf(maite)).map(({ kind }) => kind)).not.toContain('admin_passed_on');
  });
});
