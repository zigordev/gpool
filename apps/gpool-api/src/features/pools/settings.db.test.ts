import { expectProblem } from '@zigordev/test/app';
import { eq } from 'drizzle-orm';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { addCup, type Cup, hoursAgo, inHours } from '../../../test/cup.ts';
import { putInPool } from '../../../test/picks.ts';
import { historyOf, idOf, type List, makePool, putInPools, read } from '../../../test/pools.ts';
import { type Call, keeperEmail, useSignedInApp } from '../../../test/signed-in.ts';
import { heard, untilQuiet, useStreams } from '../../../test/streams.ts';
import { poolChanges, poolMembers, pools } from '../../db/schema.ts';
import type { Pool, PoolChange } from './schemas.ts';

const { server, logs, callWith, headersOf, signIn } = useSignedInApp();
const openStream = useStreams(server);
const note = 'Dinner is at nine.\n\nThe final is at the club house.';
let ada: Call;
let grace: Call;
let gracesHeaders: Readonly<Record<string, string>>;
let cup: Cup;
let pool: Pool;

beforeAll(async () => {
  ada = await signIn('ada@example.com');
  gracesHeaders = await headersOf('grace@example.com', 'Grace Hopper');
  grace = callWith(gracesHeaders);
  cup = await addCup(await signIn(keeperEmail));
});

beforeEach(async () => {
  pool = await makePool(ada, cup.season.id);
});

afterEach(async () => {
  await server.app.db.delete(pools);
});

function change(person: Call, settings: unknown) {
  return person('PATCH', `/api/v1/pools/${pool.id}`, settings);
}

async function changed(person: Call, settings: unknown): Promise<Pool> {
  const response = await change(person, settings);
  expect(response.statusCode).toBe(200);
  return response.json() as Pool;
}

function poolNow(person = ada): Promise<Pool> {
  return read<Pool>(person, `/api/v1/pools/${pool.id}`);
}

function linesOf(event: string) {
  return logs.find(event).filter(({ poolId }) => poolId === pool.id);
}

async function makeAdmin(person: Call): Promise<void> {
  const memberId = await putInPool(server.app, person, pool);
  await server.app.db
    .update(poolMembers)
    .set({ role: 'admin' })
    .where(eq(poolMembers.id, memberId));
}

describe('PATCH /api/v1/pools/{poolId}', () => {
  it('changes the settings at once, with a line in History for each, and tells the open pages', async () => {
    await putInPool(server.app, grace, pool);
    const page = await openStream(gracesHeaders);
    const picksLock = { at: 'date', date: inHours(48) };

    const answer = await changed(ada, { name: ' The office ', memberLimit: 20, picksLock, note });
    const [news] = await heard(page, 1);

    expect(answer).toEqual({
      ...pool,
      name: 'The office',
      memberCount: 2,
      memberLimit: 20,
      picksLock,
      note: { text: note, by: 'Ada Lovelace', pinnedAt: answer.updatedAt },
      updatedAt: expect.stringMatching(/Z$/),
    });
    expect(await poolNow()).toEqual(answer);
    expect(await poolNow(grace)).toMatchObject({
      name: 'The office',
      memberLimit: 20,
      picksLock,
      note: answer.note,
    });
    expect(JSON.parse(news as string)).toEqual({
      channel: `pool:${pool.id}`,
      changes: [{ type: 'pool.updated', id: pool.id }],
    });
    const { items } = await read<List<PoolChange>>(grace, `/api/v1/pools/${pool.id}/changes`);
    const line = {
      id: expect.any(String),
      by: 'Ada Lovelace',
      about: null,
      rules: null,
      name: null,
      memberLimit: null,
      picksLock: null,
      createdAt: answer.updatedAt,
    };
    expect(items.slice(0, -1)).toEqual([
      { ...line, kind: 'note_pinned' },
      {
        ...line,
        kind: 'lock_changed',
        picksLock: { before: { at: 'kick_off' }, after: picksLock },
      },
      { ...line, kind: 'limit_changed', memberLimit: { before: 200, after: 20 } },
      { ...line, kind: 'name_changed', name: { before: 'Office pool', after: 'The office' } },
    ]);
    expect(linesOf('pool.updated')).toEqual([
      expect.objectContaining({
        changes: ['name_changed', 'limit_changed', 'lock_changed', 'note_pinned'],
      }),
    ]);
    expect(JSON.stringify(logs.lines)).not.toMatch(/The office|Dinner is at nine/);
  });

  it('leaves alone what it does not name, and every other pool', async () => {
    const other = await makePool(ada, cup.season.id);
    const before = await changed(ada, { memberLimit: 20, note });

    const after = await changed(ada, { name: 'The office' });

    expect(after).toEqual({ ...before, name: 'The office', updatedAt: after.updatedAt });
    expect(await read<Pool>(ada, `/api/v1/pools/${other.id}`)).toEqual(other);
  });

  it('changes how people join, with a line in History for each change', async () => {
    const answer = await changed(ada, { joining: 'after_approval' });
    await changed(ada, { joining: 'after_approval' });
    await changed(ada, { joining: 'at_once' });

    expect(answer).toEqual({ ...pool, joining: 'after_approval', updatedAt: answer.updatedAt });
    expect(await historyOf(ada, pool)).toEqual([
      { kind: 'joining_at_once', by: 'Ada Lovelace', about: null },
      { kind: 'joining_after_approval', by: 'Ada Lovelace', about: null },
      { kind: 'pool_made', by: 'Ada Lovelace', about: null },
    ]);
  });

  it('does nothing at all when everything is as it was', async () => {
    const before = await changed(ada, { memberLimit: 20, note });
    await makeAdmin(grace);
    const page = await openStream(gracesHeaders);

    const answer = await changed(grace, {
      name: `${pool.name} `,
      joining: 'at_once',
      memberLimit: 20,
      picksLock: { at: 'kick_off' },
      note: ` ${note}\n`,
    });
    await untilQuiet();

    expect(answer.updatedAt).toBe(before.updatedAt);
    expect(answer.note).toEqual(before.note);
    expect(await historyOf(ada, pool)).toHaveLength(3);
    expect(page.status).toBe(200);
    expect(page.news()).toEqual([]);
    expect(linesOf('pool.updated')).toHaveLength(1);
  });

  it('answers 400 and names every invalid field, and refuses to change nothing', async () => {
    const wrong = [
      { name: ' ', joining: 'never', memberLimit: 1, note: ' ', prize: 100 },
      { name: 'x'.repeat(51), memberLimit: 201, note: 'x'.repeat(501) },
      { name: null, memberLimit: 2.5 },
      { memberLimit: null },
      { picksLock: null },
      { picksLock: { at: 'never' } },
      { picksLock: { at: 'date' } },
      { picksLock: { at: 'date', date: 'tomorrow' } },
      { picksLock: { at: 'kick_off', date: inHours(48) } },
      {},
    ];

    const pointers: string[][] = [];
    for (const settings of wrong) {
      const { params } = expectProblem(await change(ada, settings), {
        status: 400,
        code: 'request.invalid',
      });
      pointers.push((params.errors as { pointer: string }[]).map(({ pointer }) => pointer).sort());
    }

    expect(pointers).toEqual([
      ['/joining', '/memberLimit', '/name', '/note', '/prize'],
      ['/memberLimit', '/name', '/note'],
      ['/memberLimit', '/name'],
      ['/memberLimit'],
      ['/picksLock'],
      ['/picksLock/at'],
      ['/picksLock/date'],
      ['/picksLock/date'],
      ['/picksLock/date'],
      [''],
    ]);
    expect(await poolNow()).toEqual(pool);
  });
});

describe('the date on which picks lock', () => {
  it('has to be in the future, and nothing else is saved with one that has passed', async () => {
    const refused = await change(ada, {
      name: 'The office',
      picksLock: { at: 'date', date: hoursAgo(1) },
    });

    const { params } = expectProblem(refused, { status: 400, code: 'request.invalid' });
    expect(params.errors).toEqual([
      expect.objectContaining({ pointer: '/picksLock/date', code: 'date_passed' }),
    ]);
    expect(await poolNow()).toEqual(pool);
  });

  it('changes nothing when it is the one that the pool has, also once it has passed', async () => {
    await changed(ada, { picksLock: { at: 'date', date: inHours(1) } });
    const date = '2026-12-01T18:00:00.000Z';
    await server.app.db
      .update(pools)
      .set({ picksLockAt: new Date(date) })
      .where(eq(pools.id, pool.id));

    const answer = await changed(ada, {
      name: 'The office',
      picksLock: { at: 'date', date: '2026-12-01T18:00:00Z' },
    });

    expect(answer.picksLock).toEqual({ at: 'date', date });
    expect((await historyOf(ada, pool)).map(({ kind }) => kind)).toEqual([
      'name_changed',
      'lock_changed',
      'pool_made',
    ]);
  });
});

describe('the limit of a pool', () => {
  it('is 200 for a pool from before', async () => {
    await putInPools(server.app, { userId: await idOf(grace), seasonId: cup.season.id, count: 1 });

    const { items } = await read<List<Pool>>(grace, '/api/v1/pools');

    expect(items).toMatchObject([{ memberLimit: 200, note: null }]);
  });

  it('never goes below the people who are there or ask to be, and takes nothing else along', async () => {
    await putInPool(server.app, grace, pool);
    await changed(ada, { joining: 'after_approval' });
    const mary = await signIn('mary@example.com');
    await mary('POST', '/api/v1/invitations/acceptances', { code: pool.inviteCode });

    const refused = await change(ada, { name: 'The office', memberLimit: 2 });

    const problem = expectProblem(refused, { status: 409, code: 'pool.limit_too_low' });
    expect(problem.params).toEqual({ least: 3 });
    expect(await poolNow()).toMatchObject({ name: 'Office pool', memberLimit: 200 });
    expect(await changed(ada, { memberLimit: 3 })).toMatchObject({ memberLimit: 3 });
  });

  it('holds when somebody joins at the very moment it is set', async () => {
    const mary = await signIn('mary@example.com');
    const join = (person: Call) =>
      person('POST', '/api/v1/invitations/acceptances', { code: pool.inviteCode });

    const answers = await Promise.all([join(grace), change(ada, { memberLimit: 2 }), join(mary)]);

    const { memberCount, memberLimit } = await poolNow();
    expect(answers.map(({ statusCode }) => statusCode).sort()).toEqual([200, 200, 409]);
    expect(memberCount).toBeLessThanOrEqual(memberLimit);
  });
});

describe('the note of a pool', () => {
  it('carries the name of whoever wrote it last, until somebody takes it away', async () => {
    const first = await changed(ada, { note });
    await makeAdmin(grace);
    const second = await changed(grace, { note: 'The final is on Sunday.' });

    expect(second.note).toEqual({
      text: 'The final is on Sunday.',
      by: 'Grace Hopper',
      pinnedAt: second.updatedAt,
    });
    expect(Date.parse(second.updatedAt)).toBeGreaterThan(Date.parse(first.updatedAt));
    const renamed = await changed(ada, { name: 'The office', note: 'The final is on Sunday.' });
    expect(renamed.note).toEqual(second.note);
    expect((await changed(ada, { note: null })).note).toBeNull();
    expect((await changed(ada, { note: null })).note).toBeNull();
    expect((await historyOf(ada, pool)).map(({ kind, by }) => [kind, by])).toEqual([
      ['note_removed', 'Ada Lovelace'],
      ['name_changed', 'Ada Lovelace'],
      ['note_pinned', 'Grace Hopper'],
      ['note_pinned', 'Ada Lovelace'],
      ['pool_made', 'Ada Lovelace'],
    ]);
  });
});

describe('what the database refuses', () => {
  it.each([
    ['pools_member_limit_possible', { memberLimit: 1 }],
    ['pools_member_limit_possible', { memberLimit: 201 }],
    ['pools_note_whole', { note }],
    ['pools_note_whole', { noteAt: new Date() }],
    ['pools_picks_lock_known', { picksLock: 'never' as 'kick_off' }],
    ['pools_picks_lock_whole', { picksLock: 'date' as const }],
    ['pools_picks_lock_whole', { picksLockAt: new Date() }],
  ])('%s keeps a pool from %j', async (constraint, values) => {
    const update = server.app.db.update(pools).set(values).where(eq(pools.id, pool.id));

    await expect(update).rejects.toMatchObject({ cause: { constraint } });
  });

  it('keeps a pool from a writer without a note', async () => {
    const noteBy = await idOf(ada);

    const update = server.app.db.update(pools).set({ noteBy }).where(eq(pools.id, pool.id));

    await expect(update).rejects.toMatchObject({ cause: { constraint: 'pools_note_whole' } });
  });

  it.each([
    ['pool_changes_name_kept', { kind: 'name_changed' }],
    ['pool_changes_name_kept', { kind: 'note_pinned', name: { before: 'A', after: 'B' } }],
    ['pool_changes_member_limit_kept', { kind: 'limit_changed' }],
    [
      'pool_changes_member_limit_kept',
      { kind: 'note_pinned', memberLimit: { before: 3, after: 2 } },
    ],
    ['pool_changes_picks_lock_kept', { kind: 'lock_changed' }],
    [
      'pool_changes_picks_lock_kept',
      {
        kind: 'note_pinned',
        picksLock: { before: { at: 'kick_off' }, after: { at: 'round_start' } },
      },
    ],
  ] as const)('%s keeps %j out of History', async (constraint, line) => {
    const add = server.app.db.insert(poolChanges).values({ poolId: pool.id, ...line });

    await expect(add).rejects.toMatchObject({ cause: { constraint } });
  });
});
