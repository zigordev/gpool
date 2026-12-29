import { eq, sql } from 'drizzle-orm';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { addCup, type Cup } from '../../../test/cup.ts';
import { whileOpen } from '../../../test/locks.ts';
import { idOf, type List, makePool, read } from '../../../test/pools.ts';
import { type Call, keeperEmail, useSignedInApp } from '../../../test/signed-in.ts';
import { heard, useStreams } from '../../../test/streams.ts';
import { emailSettings, eventsOutbox, poolMembers, poolRequests, pools } from '../../db/schema.ts';
import { poolEmailQueue } from '../invitations/mail.ts';
import { type LeftPools, leaveEveryPool } from './leaving.ts';
import { lockPool } from './lock.ts';
import type { Pool, PoolChange, PoolMember } from './schemas.ts';

const { server, callWith, headersOf, signIn } = useSignedInApp({ relayInterval: 3_600_000 });
const openStream = useStreams(server);
const queue = poolEmailQueue({
  app: 'gpool-api',
  topic: 'notifications.requests.gpool-api',
  site: 'http://gpool.localhost',
});
const nothing: LeftPools = { deleted: [], passedOn: [], emails: [] };
let ane: Call;
let maite: Call;
let gorka: Call;
let gorkasHeaders: Readonly<Record<string, string>>;
let cup: Cup;
let pool: Pool;

beforeAll(async () => {
  ane = await signIn('ane@example.com', 'Ane L.');
  maite = await signIn('maite@example.com', 'Maite R.');
  gorkasHeaders = await headersOf('gorka@example.com', 'Gorka P.');
  gorka = callWith(gorkasHeaders);
  cup = await addCup(await signIn(keeperEmail));
});

beforeEach(async () => {
  pool = await makePool(ane, cup.season.id);
});

afterEach(async () => {
  await server.app.db.delete(pools);
  await server.app.db.delete(eventsOutbox);
});

async function join(person: Call, { id }: Pool, role: PoolMember['role'] = 'member') {
  const userId = await idOf(person);
  await server.app.db.insert(poolMembers).values({ poolId: id, userId, role });
}

async function ask(person: Call, { id }: Pool): Promise<void> {
  const userId = await idOf(person);
  await server.app.db.insert(poolRequests).values({ poolId: id, userId });
}

async function leaving(person: Call): Promise<() => Promise<LeftPools>> {
  const userId = await idOf(person);
  return () => leaveEveryPool(server.app.db, userId, queue);
}

async function leave(person: Call): Promise<LeftPools> {
  return (await leaving(person))();
}

async function rolesIn({ id }: Pool, person: Call): Promise<(readonly [string, string])[]> {
  const { items } = await read<List<PoolMember>>(person, `/api/v1/pools/${id}/members`);
  return items.map(({ name, role }) => [name, role] as const);
}

async function historyOf({ id }: Pool, person: Call): Promise<Partial<PoolChange>[]> {
  const { items } = await read<List<PoolChange>>(person, `/api/v1/pools/${id}/changes`);
  return items.map(({ kind, by, about }) => ({ kind, by, about }));
}

async function poolsWithoutAdmin(): Promise<number> {
  const { rows } = await server.app.db.execute(sql`
    SELECT count(*)::int AS lost FROM pools
    WHERE NOT EXISTS (
      SELECT FROM pool_members WHERE pool_id = pools.id AND role = 'admin'
    )
  `);
  return rows[0]?.lost as number;
}

function whileLocked<Answers extends readonly unknown[]>(
  { id }: Pool,
  calls: { readonly [Place in keyof Answers]: () => Promise<Answers[Place]> }
): Promise<Answers> {
  return whileOpen(server.app, { before: (tx) => lockPool(tx, eq(pools.id, id)), calls });
}

describe('the pools of an account that goes', () => {
  it('pass on to whoever has been there longest when the last admin goes', async () => {
    await join(maite, pool);
    await join(gorka, pool);
    const alone = await makePool(ane, cup.season.id, 'Alone');

    expect(await leave(ane)).toEqual({ deleted: [alone.id], passedOn: [pool.id], emails: [] });
    expect(await rolesIn(pool, maite)).toEqual([
      ['Maite R.', 'admin'],
      ['Gorka P.', 'member'],
    ]);
    expect((await historyOf(pool, maite))[0]).toEqual({
      kind: 'admin_passed_on',
      by: null,
      about: 'Maite R.',
    });
  });

  it('stay as they are with another admin, and lose a request of the person', async () => {
    await join(maite, pool, 'admin');
    await ask(gorka, pool);

    expect(await leave(gorka)).toEqual(nothing);
    expect(await server.app.db.$count(poolRequests)).toBe(0);
    expect(await leave(ane)).toEqual(nothing);
    expect((await historyOf(pool, maite)).map(({ kind }) => kind)).toEqual(['pool_made']);
  });

  it('say no to whoever still asks, once nobody is left to let them in', async () => {
    const { db } = server.app;
    await ask(gorka, pool);
    await db.insert(emailSettings).values({ userId: await idOf(gorka), language: 'es' });
    const page = await openStream(gorkasHeaders);

    const { deleted, emails } = await leave(ane);

    expect(deleted).toEqual([pool.id]);
    expect(emails).toEqual([{ requestId: expect.any(String), template: 'declined' }]);
    expect(await db.select({ value: eventsOutbox.value }).from(eventsOutbox)).toMatchObject([
      {
        value: {
          id: emails[0]?.requestId,
          data: {
            to: { email: 'gorka@example.com' },
            tags: { template: 'declined', locale: 'es' },
          },
        },
      },
    ]);
    const [news] = await heard(page, 1);
    expect(JSON.parse(news as string)).toMatchObject({
      changes: [{ type: 'pool.declined', id: pool.id }],
    });
  });
});

describe('an account that goes at the same moment as something else', () => {
  it('leaves an admin in a pool that the person makes right then', async () => {
    await join(maite, pool);

    await whileLocked(pool, [
      await leaving(ane),
      () => makePool(ane, cup.season.id, 'Made in the last moment'),
    ]);

    expect(await server.app.db.$count(pools)).toBe(2);
    expect(await poolsWithoutAdmin()).toBe(0);
  });

  it('takes its pool along before somebody with the link comes in', async () => {
    const [left, answer] = await whileLocked(pool, [
      await leaving(ane),
      () => maite('POST', '/api/v1/invitations/acceptances', { code: pool.inviteCode }),
    ]);

    expect(left.deleted).toEqual([pool.id]);
    expect(answer.statusCode).toBe(404);
    expect(await server.app.db.$count(pools)).toBe(0);
  });

  it('passes its pool on to somebody who came in just before', async () => {
    const [answer, left] = await whileLocked(pool, [
      () => maite('POST', '/api/v1/invitations/acceptances', { code: pool.inviteCode }),
      await leaving(ane),
    ]);

    expect(answer.statusCode).toBe(200);
    expect(left.passedOn).toEqual([pool.id]);
    expect(await rolesIn(pool, maite)).toEqual([['Maite R.', 'admin']]);
  });

  it('waits its turn when somebody else of the same pools goes too', async () => {
    const shared = await makePool(gorka, cup.season.id, 'Shared');
    await join(ane, shared);
    await join(maite, shared);
    await ask(maite, pool);

    const [first, second] = await whileLocked(shared, [await leaving(ane), await leaving(maite)]);

    expect(first).toMatchObject({ deleted: [pool.id], passedOn: [] });
    expect(second).toEqual(nothing);
    expect(await rolesIn(shared, gorka)).toEqual([['Gorka P.', 'admin']]);
  });
});
