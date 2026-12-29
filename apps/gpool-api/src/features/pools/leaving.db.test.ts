import { expectProblem } from '@zigordev/test/app';
import { eq } from 'drizzle-orm';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { addCup, type Cup } from '../../../test/cup.ts';
import { whileOpen } from '../../../test/locks.ts';
import { historyOf, idOf, makePool, poolsWithoutAdmin, rolesIn } from '../../../test/pools.ts';
import { type Call, keeperEmail, useSignedInApp } from '../../../test/signed-in.ts';
import { heard, useStreams } from '../../../test/streams.ts';
import { breaksReference } from '../../db/errors.ts';
import {
  emailSettings,
  eventsOutbox,
  poolMembers,
  poolRequests,
  pools,
  users,
} from '../../db/schema.ts';
import { poolEmailQueue } from '../invitations/mail.ts';
import { type LeftPool, leaveEveryPool } from './leaving.ts';
import { lockPool } from './lock.ts';
import type { Pool } from './schemas.ts';

const { server, callWith, headersOf, signIn } = useSignedInApp({ relayInterval: 3_600_000 });
const openStream = useStreams(server);
const queue = poolEmailQueue({
  app: 'gpool-api',
  topic: 'notifications.requests.gpool-api',
  site: 'http://gpool.localhost',
});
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

async function join(
  person: Call,
  { id }: Pool,
  member: Partial<typeof poolMembers.$inferInsert> = {}
) {
  const userId = await idOf(person);
  await server.app.db.insert(poolMembers).values({ poolId: id, userId, role: 'member', ...member });
}

async function ask(person: Call, { id }: Pool): Promise<void> {
  const userId = await idOf(person);
  await server.app.db.insert(poolRequests).values({ poolId: id, userId });
}

async function leaving(person: Call): Promise<() => Promise<LeftPool[]>> {
  const userId = await idOf(person);
  return () => leaveEveryPool(server.app.db, userId, queue);
}

async function leave(person: Call): Promise<LeftPool[]> {
  return (await leaving(person))();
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
    await join(gorka, pool, { createdAt: new Date('2026-12-01T10:00:00Z') });
    const alone = await makePool(ane, cup.season.id, 'Alone');

    expect(await leave(ane)).toEqual([
      { poolId: pool.id, outcome: 'passed_on', emails: [] },
      { poolId: alone.id, outcome: 'deleted', emails: [] },
    ]);
    expect(await rolesIn(maite, pool)).toEqual([
      ['Gorka P.', 'admin'],
      ['Maite R.', 'member'],
    ]);
    expect((await historyOf(maite, pool)).slice(0, 2)).toEqual([
      { kind: 'admin_passed_on', by: null, about: 'Gorka P.' },
      { kind: 'member_left', by: 'Ane L.', about: null },
    ]);
  });

  it('stay as they are with another admin, and lose a request of the person', async () => {
    await join(maite, pool, { role: 'admin' });
    await ask(gorka, pool);

    expect(await leave(gorka)).toEqual([]);
    expect(await server.app.db.$count(poolRequests)).toBe(0);
    expect(await leave(ane)).toEqual([{ poolId: pool.id, outcome: 'goes_on', emails: [] }]);
    expect((await historyOf(maite, pool)).map(({ kind }) => kind)).toEqual([
      'member_left',
      'pool_made',
    ]);
  });

  it('say no to whoever still asks, once nobody is left to let them in', async () => {
    const { db } = server.app;
    await ask(gorka, pool);
    await db.insert(emailSettings).values({ userId: await idOf(gorka), language: 'es' });
    const page = await openStream(gorkasHeaders);

    const [left] = await leave(ane);

    expect(left).toEqual({
      poolId: pool.id,
      outcome: 'deleted',
      emails: [{ requestId: expect.any(String), template: 'declined' }],
    });
    expect(await db.select({ value: eventsOutbox.value }).from(eventsOutbox)).toMatchObject([
      {
        value: {
          id: left?.emails[0]?.requestId,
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
  it('cannot be deleted while it is in a pool that the person makes right then', async () => {
    const { db } = server.app;
    const userId = await idOf(ane);
    await join(maite, pool);

    await whileLocked(pool, [
      await leaving(ane),
      () => makePool(ane, cup.season.id, 'Made in the last moment'),
    ]);

    const refusal = await db
      .delete(users)
      .where(eq(users.id, userId))
      .catch((error) => error);
    expect(breaksReference(refusal, 'pool_members_user_id_users_id_fk')).toBe(true);
    expect(await db.$count(pools)).toBe(2);
    expect(await poolsWithoutAdmin(server.app)).toBe(0);
  });

  it('answers 401 to a pool that the person still tries to make', async () => {
    const mary = await signIn('mary@example.com', 'Mary W.');
    const userId = await idOf(mary);

    const [late] = await whileOpen(server.app, {
      before: (tx) => tx.delete(users).where(eq(users.id, userId)),
      calls: [() => mary('POST', '/api/v1/pools', { name: 'Too late', seasonId: cup.season.id })],
    });

    expectProblem(late, { status: 401, code: 'auth.unauthenticated' });
    expect(await server.app.db.$count(pools)).toBe(1);
  });

  it('takes its pool along before somebody with the link comes in', async () => {
    const [left, answer] = await whileLocked(pool, [
      await leaving(ane),
      () => maite('POST', '/api/v1/invitations/acceptances', { code: pool.inviteCode }),
    ]);

    expect(left).toMatchObject([{ poolId: pool.id, outcome: 'deleted' }]);
    expect(answer.statusCode).toBe(404);
    expect(await server.app.db.$count(pools)).toBe(0);
  });

  it('passes its pool on to somebody who came in just before', async () => {
    const [answer, left] = await whileLocked(pool, [
      () => maite('POST', '/api/v1/invitations/acceptances', { code: pool.inviteCode }),
      await leaving(ane),
    ]);

    expect(answer.statusCode).toBe(200);
    expect(left).toMatchObject([{ poolId: pool.id, outcome: 'passed_on' }]);
    expect(await rolesIn(maite, pool)).toEqual([['Maite R.', 'admin']]);
  });

  it('waits its turn when somebody else of the same pools goes too', async () => {
    const shared = await makePool(gorka, cup.season.id, 'Shared');
    await join(ane, shared);
    await join(maite, shared);
    await ask(maite, pool);

    const [first, second] = await whileLocked(shared, [await leaving(ane), await leaving(maite)]);

    expect(first).toMatchObject([
      { poolId: pool.id, outcome: 'deleted' },
      { poolId: shared.id, outcome: 'goes_on' },
    ]);
    expect(second).toMatchObject([{ poolId: shared.id, outcome: 'goes_on' }]);
    expect(await rolesIn(gorka, shared)).toEqual([['Gorka P.', 'admin']]);
  });
});
