import { eq, sql } from 'drizzle-orm';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { addCup, addPlayedMatch, type Cup, clearMatchData } from '../../../test/cup.ts';
import { whileOpen } from '../../../test/locks.ts';
import { addResult, pickScore, putInPool, putResult, saveResult } from '../../../test/picks.ts';
import { makePool } from '../../../test/pools.ts';
import { type Call, keeperEmail, useSignedInApp } from '../../../test/signed-in.ts';
import { heard, untilQuiet, useStreams } from '../../../test/streams.ts';
import { ledgerLines, poolMembers, pools, results, users } from '../../db/schema.ts';
import { lockPool } from '../pools/lock.ts';
import type { Pool } from '../pools/schemas.ts';
import { readyMade } from '../rules/ready-made.ts';
import { scoreMatch } from './service.ts';

const { server, logs, headersOf, callWith, signIn } = useSignedInApp({
  pollingIntervalSeconds: 0.5,
});
const openStream = useStreams(server);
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

function runsOf(matchId: string, count: number, event = 'match.scored') {
  return vi.waitFor(
    () => {
      const runs = logs.find(event).filter((line) => line.matchId === matchId);
      expect(runs).toHaveLength(count);
      return runs;
    },
    { timeout: 10_000, interval: 50 }
  );
}

async function pointsFor(matchId: string): Promise<string[]> {
  const lines = await server.app.db
    .select({ name: users.name, rule: ledgerLines.rule, points: ledgerLines.points })
    .from(ledgerLines)
    .innerJoin(poolMembers, eq(poolMembers.id, ledgerLines.memberId))
    .innerJoin(users, eq(users.id, poolMembers.userId))
    .where(eq(ledgerLines.matchId, matchId))
    .orderBy(users.name);
  return lines.map(({ name, rule, points }) => `${name}: ${points} for ${rule}`);
}

describe('the points of a match', () => {
  it('follow its result by the rules of each pool, and leave out whoever picked nothing', async () => {
    const office = await makePool(ada, cup.season.id, 'Office');
    const family = await makePool(grace, cup.season.id, 'Family', 'four_three_two');
    await putInPool(server.app, ada, family);
    const matchId = await addPlayedMatch(cup);
    await pickScore(server.app, office.memberId, matchId, '2-1');
    await pickScore(server.app, family.memberId, matchId, '3-2');

    await saveResult(keeper, matchId, '2-1');

    expect(await runsOf(matchId, 1)).toEqual([
      expect.objectContaining({ level: 'info', pools: 2, changed: 2 }),
    ]);
    expect(await pointsFor(matchId)).toEqual([
      'Ada: 10 for exact_score',
      'Grace: 3 for goal_difference',
    ]);
  });

  it('are counted again when the result changes, stay while it is the same, and go when it goes', async () => {
    const pool = await makePool(ada, cup.season.id);
    const matchId = await addPlayedMatch(cup);
    await pickScore(server.app, pool.memberId, matchId, '2-1');

    await saveResult(keeper, matchId, '2-1');
    await saveResult(keeper, matchId, '2-1');

    expect(await runsOf(matchId, 2)).toEqual([
      expect.objectContaining({ pools: 1, changed: 1 }),
      expect.objectContaining({ pools: 1, changed: 0 }),
    ]);
    expect(await pointsFor(matchId)).toEqual(['Ada: 10 for exact_score']);

    await saveResult(keeper, matchId, '3-0');
    await runsOf(matchId, 3);

    expect(await pointsFor(matchId)).toEqual(['Ada: 5 for outcome']);

    await keeper('DELETE', `/api/v1/matches/${matchId}/result`);
    await runsOf(matchId, 4);

    expect(await pointsFor(matchId)).toEqual([]);
  });

  it('are not counted for a result that is not saved after all', async () => {
    const matchId = await addPlayedMatch(cup);
    const { db } = server.app;
    await db.execute(sql`
      CREATE FUNCTION refuse() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE 'refused'; END $$;
      CREATE CONSTRAINT TRIGGER refused AFTER INSERT ON results
      DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION refuse();
    `);

    const response = await putResult(keeper, matchId, '2-1');
    await db.execute(sql`DROP FUNCTION refuse CASCADE`);

    expect(response.statusCode).toBe(500);
    const { rows } = await db.execute(
      sql`SELECT id FROM pgboss.job WHERE data->>'matchId' = ${matchId}`
    );
    expect(rows).toEqual([]);
  });

  it.each([
    ['after extra time', '1-1', { extraTime: '2-1' }, ['Ada: 10 for exact_score']],
    [
      'on penalties, as a draw',
      '1-1',
      { extraTime: '2-2', shootOut: '4-5' },
      ['Grace: 5 for outcome'],
    ],
    ['on penalties without extra time', '1-1', { shootOut: '4-2' }, ['Grace: 10 for exact_score']],
  ])('follow the score of a match that ended %s', async (_, ninety, ending, expected) => {
    const pool = await makePool(ada, cup.season.id);
    const matchId = await addPlayedMatch(cup, cup.round('final'));
    await pickScore(server.app, pool.memberId, matchId, '2-1');
    await pickScore(server.app, await putInPool(server.app, grace, pool), matchId, '1-1');

    await saveResult(keeper, matchId, ninety, ending);
    await runsOf(matchId, 1);

    expect(await pointsFor(matchId)).toEqual(expected);
  });

  it('send a notice to the pools of the season, also where nobody earned any, and to no other', async () => {
    const headers = await headersOf('mary@example.com', 'Mary');
    const mary = callWith(headers);
    const pool = await makePool(mary, cup.season.id);
    const other = await addCup(keeper, '2032');
    await makePool(mary, other.season.id, 'Later');
    const matchId = await addPlayedMatch(cup);
    const stream = await openStream(headers);

    await saveResult(keeper, matchId, '2-1');
    const news = await heard(stream, 2);

    expect(news.map((text) => JSON.parse(text) as unknown)).toEqual([
      {
        channel: `season:${cup.season.id}`,
        changes: [{ type: 'season.updated', id: cup.season.id }],
      },
      {
        channel: `pool:${pool.id}`,
        changes: [{ type: 'standings.updated', id: pool.id }],
      },
    ]);
    expect(await runsOf(matchId, 1)).toEqual([expect.objectContaining({ pools: 1, changed: 0 })]);
    await untilQuiet();
    expect(stream.news()).toHaveLength(2);
  });

  it('come to a pool that fails with a later try, hold no other pool back, and only the last failure is an error', async () => {
    const pool = await makePool(ada, cup.season.id);
    const other = await makePool(grace, cup.season.id);
    const matchId = await addPlayedMatch(cup);
    await pickScore(server.app, pool.memberId, matchId, '2-1');
    await pickScore(server.app, other.memberId, matchId, '1-0');
    const { db } = server.app;
    const setRules = (rules: unknown, { id }: Pool = pool) =>
      db.execute(sql`UPDATE pools SET rules = ${JSON.stringify(rules)} WHERE id = ${id}`);
    const tryAgain = (retryCount: number) =>
      vi.waitFor(async () => {
        const { rowCount } = await db.execute(
          sql`UPDATE pgboss.job SET start_after = now(), retry_count = ${retryCount} WHERE state = 'retry' AND data->>'matchId' = ${matchId}`
        );
        expect(rowCount).toBe(1);
      });

    await setRules({});
    await saveResult(keeper, matchId, '2-1');
    await runsOf(matchId, 1, 'match.scoring_failed');

    expect(await pointsFor(matchId)).toEqual(['Grace: 5 for outcome']);

    await setRules({ matchScores: { exactScore: 7, goalDifference: 0, outcome: 1 } });
    await tryAgain(0);

    expect(await runsOf(matchId, 1)).toEqual([expect.objectContaining({ pools: 2, changed: 1 })]);
    expect(await pointsFor(matchId)).toEqual(['Ada: 7 for exact_score', 'Grace: 5 for outcome']);

    await setRules({});
    await setRules({}, other);
    await saveResult(keeper, matchId, '3-1');
    await runsOf(matchId, 3, 'match.scoring_failed');
    await tryAgain(9);

    expect(await runsOf(matchId, 5, 'match.scoring_failed')).toEqual([
      expect.objectContaining({ level: 'warn', attempt: 1, poolId: pool.id }),
      expect.objectContaining({ level: 'warn', attempt: 1, poolId: pool.id }),
      expect.objectContaining({ level: 'warn', attempt: 1, poolId: other.id }),
      expect.objectContaining({ level: 'error', attempt: 11, poolId: pool.id }),
      expect.objectContaining({ level: 'error', attempt: 11, poolId: other.id }),
    ]);
  });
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
    expect(await pointsFor(matchId)).toEqual(['Ada: 10 for exact_score']);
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
    expect(await pointsFor(matchId)).toEqual(['Ada: 3 for exact_score']);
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

    expect(await pointsFor(matchId)).toEqual(['Ada: 5 for outcome']);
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

    expect(await pointsFor(matchId)).toEqual(['Ada: 10 for exact_score']);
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
    expect(await pointsFor(matchId)).toEqual(['Grace: 10 for exact_score']);
  });
});
