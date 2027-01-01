import { eq, sql } from 'drizzle-orm';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { addCup, addPlayedMatch, type Cup, clearMatchData } from '../../../test/cup.ts';
import { pointsFor } from '../../../test/ledger.ts';
import { whileOpen } from '../../../test/locks.ts';
import { addResult, pickScore, putInPool } from '../../../test/picks.ts';
import { makePool } from '../../../test/pools.ts';
import { type Call, keeperEmail, useSignedInApp } from '../../../test/signed-in.ts';
import { ledgerLines, poolMembers, pools, results } from '../../db/schema.ts';
import { lockPool } from '../pools/lock.ts';
import { readyMade } from '../rules/ready-made.ts';
import { mostAtOnce } from './repository.ts';
import { scoreMatch, scorePool } from './service.ts';

const { server, signIn } = useSignedInApp();
let keeper: Call;
let ada: Call;
let grace: Call;
let cup: Cup;

beforeAll(async () => {
  keeper = await signIn(keeperEmail);
  ada = await signIn('ada@example.com', 'Ada');
  grace = await signIn('grace@example.com', 'Grace');
});

beforeEach(async () => {
  cup = await addCup(keeper);
});

afterEach(async () => {
  await clearMatchData(server.app);
});

describe('counting the points of a match', () => {
  it('once, also when two counts meet', async () => {
    const pool = await makePool(ada, cup.season.id);
    const matchId = await addPlayedMatch(cup);
    await pickScore(server.app, pool.memberId, matchId, '2-1');
    await addResult(server.app, matchId, '2-1');
    const count = () => scoreMatch(server.app.db, matchId);

    const counts = await whileOpen(server.app, {
      before: (tx) => lockPool(tx, eq(pools.id, pool.id)),
      calls: [count, count],
    });

    expect(counts.map(({ changed }) => changed).sort()).toEqual([0, 1]);
    expect(await pointsFor(server.app, matchId)).toEqual(['Ada: 10 for exact_score']);
  });

  it('takes the rules of the pool as they are by then', async () => {
    const pool = await makePool(ada, cup.season.id);
    const matchId = await addPlayedMatch(cup);
    await pickScore(server.app, pool.memberId, matchId, '2-1');
    await addResult(server.app, matchId, '2-1');
    const { db } = server.app;
    await scoreMatch(db, matchId);
    await db.update(pools).set({ rules: readyMade.simple }).where(eq(pools.id, pool.id));

    const count = await scoreMatch(db, matchId);

    expect(count).toEqual({ pools: 1, changed: 1 });
    expect(await pointsFor(server.app, matchId)).toEqual(['Ada: 3 for exact_score']);
  });

  it('takes the result as it is once the pool is free', async () => {
    const pool = await makePool(ada, cup.season.id);
    const matchId = await addPlayedMatch(cup);
    await pickScore(server.app, pool.memberId, matchId, '2-1');
    await addResult(server.app, matchId, '2-1');

    await whileOpen(server.app, {
      before: (tx) => lockPool(tx, eq(pools.id, pool.id)),
      calls: [() => scoreMatch(server.app.db, matchId)],
      after: (tx) => tx.update(results).set({ homeGoals: 5 }).where(eq(results.matchId, matchId)),
    });

    expect(await pointsFor(server.app, matchId)).toEqual(['Ada: 5 for outcome']);
  });

  it('leaves out who leaves at the same moment', async () => {
    const pool = await makePool(ada, cup.season.id);
    const matchId = await addPlayedMatch(cup);
    const leaver = await putInPool(server.app, grace, pool);
    await pickScore(server.app, pool.memberId, matchId, '2-1');
    await pickScore(server.app, leaver, matchId, '2-1');
    await addResult(server.app, matchId, '2-1');

    await whileOpen(server.app, {
      before: async (tx) => {
        await lockPool(tx, eq(pools.id, pool.id));
        await tx.delete(poolMembers).where(eq(poolMembers.id, leaver));
      },
      calls: [() => scoreMatch(server.app.db, matchId)],
    });

    expect(await pointsFor(server.app, matchId)).toEqual(['Ada: 10 for exact_score']);
  });

  it('goes on without a pool that ends at the same moment', async () => {
    const ending = await makePool(ada, cup.season.id);
    const staying = await makePool(grace, cup.season.id);
    const matchId = await addPlayedMatch(cup);
    await pickScore(server.app, staying.memberId, matchId, '2-1');
    await addResult(server.app, matchId, '2-1');

    const [count] = await whileOpen(server.app, {
      before: (tx) => tx.delete(pools).where(eq(pools.id, ending.id)),
      calls: [() => scoreMatch(server.app.db, matchId)],
    });

    expect(count).toEqual({ pools: 2, changed: 1 });
    expect(await pointsFor(server.app, matchId)).toEqual(['Grace: 10 for exact_score']);
  });
});

describe('counting the points of a pool', () => {
  it('takes away the points of a match that has no result any more', async () => {
    const pool = await makePool(ada, cup.season.id);
    const matchId = await addPlayedMatch(cup);
    await pickScore(server.app, pool.memberId, matchId, '2-1');
    await addResult(server.app, matchId, '2-1');
    const { db } = server.app;

    const first = await scorePool(db, pool.id);
    const again = await scorePool(db, pool.id);
    await db.delete(results).where(eq(results.matchId, matchId));
    const without = await scorePool(db, pool.id);

    expect([first, again, without]).toEqual([
      { changed: true },
      { changed: false },
      { changed: true },
    ]);
    expect(await pointsFor(server.app, matchId)).toEqual([]);
  });

  it('keeps every line, also when there are more than one statement writes', async () => {
    const pool = await makePool(ada, cup.season.id);
    const { db } = server.app;
    const lines = mostAtOnce + 1;
    await db.execute(sql`
      WITH played AS (
        INSERT INTO matches (round_id, kick_off)
        SELECT ${cup.round('matchday')}::uuid, now() - interval '3 hours'
        FROM generate_series(1, ${lines}::int) RETURNING id
      ), ended AS (
        INSERT INTO results (match_id, home_goals, away_goals) SELECT id, 1, 0 FROM played
      )
      INSERT INTO score_picks (member_id, match_id, home_goals, away_goals)
      SELECT ${pool.memberId}::uuid, id, 1, 0 FROM played
    `);

    const first = await scorePool(db, pool.id);
    const again = await scorePool(db, pool.id);

    expect([first, again]).toEqual([{ changed: true }, { changed: false }]);
    expect(await db.select({ id: ledgerLines.id }).from(ledgerLines)).toHaveLength(lines);
  });

  it('comes out the same when a match of it is counted at that moment', async () => {
    const pool = await makePool(ada, cup.season.id);
    const matchId = await addPlayedMatch(cup);
    const other = await addPlayedMatch(cup, cup.round('matchday', 2), ['Italy', 'Albania']);
    for (const played of [matchId, other]) {
      await pickScore(server.app, pool.memberId, played, '2-1');
      await addResult(server.app, played, '2-1');
    }
    const { db } = server.app;

    const counts = await whileOpen(server.app, {
      before: (tx) => lockPool(tx, eq(pools.id, pool.id)),
      calls: [() => scoreMatch(db, matchId), () => scorePool(db, pool.id)],
      after: (tx) => tx.update(pools).set({ rules: readyMade.simple }).where(eq(pools.id, pool.id)),
    });

    expect(counts).toHaveLength(2);
    expect(await pointsFor(server.app, matchId)).toEqual(['Ada: 3 for exact_score']);
    expect(await pointsFor(server.app, other)).toEqual(['Ada: 3 for exact_score']);
  });

  it('ends without points when the pool ends at the same moment', async () => {
    const pool = await makePool(ada, cup.season.id);

    const [count] = await whileOpen(server.app, {
      before: (tx) => tx.delete(pools).where(eq(pools.id, pool.id)),
      calls: [() => scorePool(server.app.db, pool.id)],
    });

    expect(count).toEqual({ changed: false });
  });
});
