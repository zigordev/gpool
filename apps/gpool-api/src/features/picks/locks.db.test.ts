import { expectProblem } from '@zigordev/test/app';
import { eq } from 'drizzle-orm';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  addCup,
  addMatch,
  type Cup,
  clearMatchData,
  hoursAgo,
  inHours,
} from '../../../test/cup.ts';
import { pickScore, putInPool, putPick } from '../../../test/picks.ts';
import { type List, makePool, read } from '../../../test/pools.ts';
import { type Call, keeperEmail, useSignedInApp } from '../../../test/signed-in.ts';
import { pools, roundLocks, rounds } from '../../db/schema.ts';
import type { Match } from '../matches/schemas.ts';
import { lockPool } from '../pools/lock.ts';
import type { Pool } from '../pools/schemas.ts';
import type { PicksLock } from './lock.ts';
import type { PickedMatch, PoolMatch, PoolRound, PoolRoundDetail } from './schemas.ts';

const { server, signIn } = useSignedInApp();
let keeper: Call;
let ada: Call;
let grace: Call;
let cup: Cup;
let pool: Pool;
let graceId: string;

beforeAll(async () => {
  keeper = await signIn(keeperEmail);
  ada = await signIn('ada@example.com', 'Ada');
  grace = await signIn('grace@example.com', 'Grace');
});

beforeEach(async () => {
  cup = await addCup(keeper);
  pool = await makePool(ada, cup.season.id);
  graceId = await putInPool(server.app, grace, pool);
});

afterEach(async () => {
  await clearMatchData(server.app);
});

async function lock(picksLock: PicksLock, { id }: Pool = pool): Promise<void> {
  const response = await ada('PATCH', `/api/v1/pools/${id}`, { picksLock });
  expect(response.statusCode).toBe(200);
}

async function lockedSince(date: string, { id }: Pool = pool): Promise<void> {
  await lock({ at: 'date', date: inHours(1) });
  await server.app.db
    .update(pools)
    .set({ picksLockAt: new Date(date) })
    .where(eq(pools.id, id));
}

async function move({ id }: Match, kickOff: string): Promise<void> {
  const response = await keeper('PATCH', `/api/v1/matches/${id}`, { kickOff });
  expect(response.statusCode).toBe(200);
}

async function matchOf({ id, roundId }: Match, where: Pool = pool): Promise<PickedMatch> {
  const url = `/api/v1/pools/${where.id}/rounds/${roundId}`;
  const { matches } = await read<PoolRoundDetail>(ada, url);
  return matches.find((match) => match.id === id) as PickedMatch;
}

async function locksOf(matches: readonly Match[], where: Pool = pool): Promise<string[]> {
  return Promise.all(matches.map(async (match) => (await matchOf(match, where)).locksAt));
}

async function openOf(matches: readonly Match[], where: Pool = pool): Promise<boolean[]> {
  return Promise.all(matches.map(async (match) => (await matchOf(match, where)).open));
}

async function dueIn({ id }: Pool = pool) {
  const { items } = await read<List<PoolRound>>(ada, `/api/v1/pools/${id}/rounds`);
  const due = items.filter((round) => round.due);
  const { missingPicks } = await read<Pool>(ada, `/api/v1/pools/${id}`);
  expect(due.reduce((sum, round) => sum + round.missingPicks, 0)).toBe(missingPicks);
  return {
    due: due.map(({ kind, position }) => `${kind} ${position}`),
    current: items.filter(({ current }) => current).map(({ position }) => position),
    missingPicks,
  };
}

async function twoDays() {
  const [first, second] = [cup.round('matchday', 1), cup.round('matchday', 2)];
  return {
    opening: await addMatch(cup, inHours(2), first),
    later: await addMatch(cup, inHours(30), first, ['Italy', 'Albania']),
    next: await addMatch(cup, inHours(60), second, ['Spain', 'Italy']),
    last: await addMatch(cup, inHours(90), second, ['Croatia', 'Albania']),
  };
}

describe('a pool that locks each round at its first kick-off', () => {
  it('closes every match of the round at that moment, and shows its picks', async () => {
    const { opening, later, next, last } = await twoDays();
    await pickScore(server.app, graceId, later.id, '2-1');
    await lock({ at: 'round_start' });

    expect(await locksOf([opening, later, next, last])).toEqual([
      opening.kickOff,
      opening.kickOff,
      next.kickOff,
      next.kickOff,
    ]);
    expect(await openOf([opening, later, next, last])).toEqual([true, true, true, true]);

    await move(opening, hoursAgo(0.1));

    expect(await openOf([opening, later, next, last])).toEqual([false, false, true, true]);
    expectProblem(await putPick(ada, pool, later, '1-0'), { status: 409, code: 'pick.locked' });
    expect((await putPick(ada, pool, last, '1-0')).statusCode).toBe(200);
    const { picks } = await read<PoolMatch>(ada, `/api/v1/pools/${pool.id}/matches/${later.id}`);
    expect(picks).toMatchObject([
      { name: 'Grace', pick: { home: 2, away: 1 } },
      { name: 'Ada', pick: null },
    ]);
    const ofGrace = `/api/v1/pools/${pool.id}/rounds/${later.roundId}?memberId=${graceId}`;
    expect((await read<PoolRoundDetail>(ada, ofGrace)).matches[1]?.pick).toMatchObject({ home: 2 });
  });

  it('counts a match whose teams nobody knows yet, and follows a kick-off that moves', async () => {
    const roundId = cup.round('semi_finals');
    const [open] = await cup.save(cup.planned(roundId, [null, null], inHours(5)));
    const known = await addMatch(cup, inHours(30), roundId);
    await lock({ at: 'round_start' });

    expect(await locksOf([known])).toEqual([open?.kickOff]);

    await move(open as Match, inHours(40));
    expect(await locksOf([known])).toEqual([known.kickOff]);
  });
});

describe('a pool that locks on one date', () => {
  it('closes everything then, and no match later than its kick-off', async () => {
    const { opening, later, next } = await twoDays();
    const final = await addMatch(cup, inHours(700), cup.round('final'), ['Spain', 'Germany']);
    const date = inHours(40);
    await lock({ at: 'date', date });

    expect(await locksOf([opening, later, next, final])).toEqual([
      opening.kickOff,
      later.kickOff,
      date,
      date,
    ]);
  });

  it('shows the picks from the date on, and takes none for teams that come later', async () => {
    const { later } = await twoDays();
    const [half] = await cup.save(
      cup.planned(cup.round('semi_finals'), ['Spain', null], inHours(400))
    );
    await pickScore(server.app, graceId, later.id, '2-1');
    await lockedSince(hoursAgo(1));

    const { picks } = await read<PoolMatch>(ada, `/api/v1/pools/${pool.id}/matches/${later.id}`);
    expect(picks).toMatchObject([{ pick: { home: 2, away: 1 } }, { pick: null }]);

    const awayTeamId = cup.team('Germany').id;
    await keeper('PATCH', `/api/v1/matches/${half?.id}`, { awayTeamId });
    const known = { ...(half as Match), awayTeam: cup.team('Germany') };
    expectProblem(await putPick(ada, pool, known, '1-0'), { status: 409, code: 'pick.locked' });
    expect(await dueIn()).toEqual({ due: [], current: [], missingPicks: 0 });
  });
});

describe('a new choice of when picks lock', () => {
  it('counts from the next round on, and closes no match of a round that has started', async () => {
    const { opening, later, next, last } = await twoDays();
    await move(opening, hoursAgo(1));

    await lock({ at: 'round_start' });

    expect(await locksOf([later, next, last])).toEqual([later.kickOff, next.kickOff, next.kickOff]);
    expect(await openOf([later])).toEqual([true]);

    await lock({ at: 'date', date: inHours(20) });
    expect(await locksOf([later])).toEqual([later.kickOff]);
  });

  it('opens nothing again in a round that has started, whatever is chosen later', async () => {
    const { opening, later, next, last } = await twoDays();
    await lock({ at: 'round_start' });
    const started = hoursAgo(1);
    await move(opening, started);

    for (const choice of [{ at: 'kick_off' }, { at: 'date', date: inHours(80) }] as const) {
      await lock(choice);
      expect(await locksOf([later])).toEqual([started]);
      expect(await openOf([later])).toEqual([false]);
    }
    expect(await openOf([next, last])).toEqual([true, true]);
  });

  it('opens nothing again where a pick shows since a date, and the other rounds from then on', async () => {
    const { later, next } = await twoDays();
    const passed = hoursAgo(1);
    await pickScore(server.app, graceId, later.id, '2-1');
    await lockedSince(passed);
    expect(await openOf([later, next])).toEqual([false, false]);

    await lock({ at: 'kick_off' });

    expect(await locksOf([later, next])).toEqual([passed, next.kickOff]);
    expect(await openOf([later, next])).toEqual([false, true]);

    const date = inHours(50);
    await lock({ at: 'date', date });
    expect(await locksOf([later, next])).toEqual([passed, date]);
  });

  it('takes a round that starts within a minute as one that has started', async () => {
    const { opening, later, next } = await twoDays();
    await lock({ at: 'round_start' });
    const [soon, notYet] = [inHours(30 / 3600), inHours(90 / 3600)];
    await move(opening, soon);
    await move(next, notYet);

    await lock({ at: 'kick_off' });

    expect(await locksOf([later])).toEqual([soon]);
    const kept = await server.app.db.select({ roundId: roundLocks.roundId }).from(roundLocks);
    expect(kept).toEqual([{ roundId: opening.roundId }]);
  });

  it('is of that pool only', async () => {
    const family = await makePool(ada, cup.season.id, 'Family');
    const { opening, later, next, last } = await twoDays();
    await pickScore(server.app, family.memberId, last.id, '1-0');
    await lock({ at: 'round_start' }, family);
    const started = hoursAgo(1);
    await move(opening, started);
    await lock({ at: 'round_start' });
    await lockedSince(hoursAgo(0.5));

    await lock({ at: 'kick_off' });

    expect(await locksOf([later, next, last])).toEqual([later.kickOff, next.kickOff, last.kickOff]);
    expect(await locksOf([later, next, last], family)).toEqual([
      started,
      next.kickOff,
      next.kickOff,
    ]);
  });
});

describe('a pick that arrives while an admin changes the pool', () => {
  it('is saved at once, and waits for nobody', async () => {
    const { next } = await twoDays();

    const response = await server.app.db.transaction(async (tx) => {
      await lockPool(tx, eq(pools.id, pool.id));
      return putPick(ada, pool, next, '1-0');
    });

    expect(response.statusCode).toBe(200);
  });
});

describe('the rounds that are due', () => {
  it('are all that lock at the same moment, and the pool counts what is missing in each', async () => {
    await twoDays();

    expect(await dueIn()).toEqual({ due: ['matchday 1'], current: [1], missingPicks: 2 });

    await lock({ at: 'date', date: inHours(1) });
    expect(await dueIn()).toEqual({
      due: ['matchday 1', 'matchday 2'],
      current: [1],
      missingPicks: 4,
    });
  });

  it('are all that take a pick in a pool that locks on one date, also while a match starts before it', async () => {
    const { opening } = await twoDays();
    const date = inHours(50);
    const both = { due: ['matchday 1', 'matchday 2'], current: [1] };

    await lock({ at: 'date', date });
    expect(await dueIn()).toEqual({ ...both, missingPicks: 4 });

    await lock({ at: 'kick_off' });
    await move(opening, hoursAgo(1));
    expect(await dueIn()).toEqual({ due: ['matchday 1'], current: [1], missingPicks: 1 });

    await lock({ at: 'date', date });
    expect(await dueIn()).toEqual({ ...both, missingPicks: 3 });
  });

  it('are two when a match of another round starts together with the next one', async () => {
    const { opening, next, last } = await twoDays();
    expect((await putPick(ada, pool, opening, '1-0')).statusCode).toBe(200);
    await move(last, opening.kickOff);

    expect(await dueIn()).toEqual({
      due: ['matchday 1', 'matchday 2'],
      current: [1],
      missingPicks: 3,
    });
    expect((await putPick(ada, pool, next, '1-0')).statusCode).toBe(200);
    expect(await dueIn()).toMatchObject({ missingPicks: 2 });
  });
});

describe('the database itself', () => {
  it.each([
    ['round_locks_picks_lock_known', { picksLock: 'never' as 'kick_off' }],
    ['round_locks_picks_lock_whole', { picksLock: 'date' as const }],
    [
      'round_locks_picks_lock_whole',
      { picksLock: 'round_start' as const, picksLockAt: new Date() },
    ],
  ])('%s keeps %j from a round', async (constraint, values) => {
    const roundId = cup.round('matchday', 1);

    const add = server.app.db.insert(roundLocks).values({ poolId: pool.id, roundId, ...values });

    await expect(add).rejects.toMatchObject({ cause: { constraint } });
  });

  it('lets the kept locks go with their pool, and with their round', async () => {
    const family = await makePool(ada, cup.season.id, 'Family');
    const kept = { picksLock: 'round_start' } as const;
    await server.app.db.insert(roundLocks).values([
      { ...kept, poolId: pool.id, roundId: cup.round('matchday', 1) },
      { ...kept, poolId: family.id, roundId: cup.round('matchday', 1) },
    ]);

    await server.app.db.delete(pools).where(eq(pools.id, family.id));
    const left = await server.app.db.select({ poolId: roundLocks.poolId }).from(roundLocks);
    expect(left).toEqual([{ poolId: pool.id }]);

    await server.app.db.delete(rounds).where(eq(rounds.id, cup.round('matchday', 1)));
    expect(await server.app.db.$count(roundLocks)).toBe(0);
  });
});
