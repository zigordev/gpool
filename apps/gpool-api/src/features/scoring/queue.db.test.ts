import { eq, sql } from 'drizzle-orm';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { addCup, addPlayedMatch, type Cup, clearMatchData } from '../../../test/cup.ts';
import { whileOpen } from '../../../test/locks.ts';
import { addResult, pickScore, putInPool, putResult, saveResult } from '../../../test/picks.ts';
import { makePool, read } from '../../../test/pools.ts';
import { type Call, keeperEmail, useSignedInApp } from '../../../test/signed-in.ts';
import { heard, untilQuiet, useStreams } from '../../../test/streams.ts';
import { ledgerLines, poolMembers, pools, results, users } from '../../db/schema.ts';
import { lockPool } from '../pools/lock.ts';
import type { Pool } from '../pools/schemas.ts';
import { readyMade } from '../rules/ready-made.ts';
import type { RuleSetId } from '../rules/schemas.ts';
import { mostAtOnce } from './repository.ts';
import { scoreMatch, scorePool } from './service.ts';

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

function runsOf(id: string, count: number, event = 'match.scored') {
  return vi.waitFor(
    () => {
      const runs = logs.find(event).filter(({ matchId, poolId }) => id === (matchId ?? poolId));
      expect(runs).toHaveLength(count);
      return runs;
    },
    { timeout: 10_000, interval: 50 }
  );
}

function runsOfPool({ id }: Pool, count: number, event = 'pool.scored') {
  return runsOf(id, count, event);
}

async function whileRefused<Answer>(
  table: 'results' | 'pool_changes' | 'ledger_lines',
  act: () => Promise<Answer>
): Promise<Answer> {
  const { db } = server.app;
  await db.execute(sql`
    CREATE FUNCTION refuse() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE 'refused'; END $$;
    CREATE CONSTRAINT TRIGGER refused AFTER INSERT ON ${sql.identifier(table)}
    DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION refuse();
  `);
  try {
    return await act();
  } finally {
    await db.execute(sql`DROP FUNCTION refuse CASCADE`);
  }
}

async function tryAgain(id: string, retryCount: number): Promise<void> {
  await vi.waitFor(async () => {
    const { rowCount } = await server.app.db.execute(sql`
      UPDATE pgboss.job SET start_after = now(), retry_count = ${retryCount}
      WHERE state = 'retry' AND ${id} IN (data->>'matchId', data->>'poolId')
    `);
    expect(rowCount).toBe(1);
  });
}

async function jobsFor(id: string): Promise<unknown> {
  const { rows } = await server.app.db.execute(
    sql`SELECT count(*)::int AS jobs FROM pgboss.job WHERE ${id} IN (data->>'matchId', data->>'poolId')`
  );
  return rows[0]?.jobs;
}

function putRules(admin: Call, { id }: Pool, set: RuleSetId) {
  return admin('PUT', `/api/v1/pools/${id}/rules`, readyMade[set]);
}

async function changeRules(...change: Parameters<typeof putRules>): Promise<void> {
  expect((await putRules(...change)).statusCode).toBe(200);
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

    const response = await whileRefused('results', () => putResult(keeper, matchId, '2-1'));

    expect(response.statusCode).toBe(500);
    expect(await jobsFor(matchId)).toBe(0);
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

    await setRules({});
    await saveResult(keeper, matchId, '2-1');
    await runsOf(matchId, 1, 'match.scoring_failed');

    expect(await pointsFor(matchId)).toEqual(['Grace: 5 for outcome']);

    await setRules({ matchScores: { exactScore: 7, goalDifference: 0, outcome: 1 } });
    await tryAgain(matchId, 0);

    expect(await runsOf(matchId, 1)).toEqual([expect.objectContaining({ pools: 2, changed: 1 })]);
    expect(await pointsFor(matchId)).toEqual(['Ada: 7 for exact_score', 'Grace: 5 for outcome']);

    await setRules({});
    await setRules({}, other);
    await saveResult(keeper, matchId, '3-1');
    await runsOf(matchId, 3, 'match.scoring_failed');
    await tryAgain(matchId, 9);

    expect(await runsOf(matchId, 5, 'match.scoring_failed')).toEqual([
      expect.objectContaining({ level: 'warn', attempt: 1, poolId: pool.id }),
      expect.objectContaining({ level: 'warn', attempt: 1, poolId: pool.id }),
      expect.objectContaining({ level: 'warn', attempt: 1, poolId: other.id }),
      expect.objectContaining({ level: 'error', attempt: 11, poolId: pool.id }),
      expect.objectContaining({ level: 'error', attempt: 11, poolId: other.id }),
    ]);
  });
});

describe('the points of a pool', () => {
  it('follow a change of its rules, for every match that has a result, and in no other pool', async () => {
    const office = await makePool(ada, cup.season.id, 'Office');
    const family = await makePool(grace, cup.season.id, 'Family');
    const graces = await putInPool(server.app, grace, office);
    const first = await addPlayedMatch(cup);
    const second = await addPlayedMatch(cup, cup.round('matchday', 2), ['Italy', 'Albania']);
    const open = await addPlayedMatch(cup, cup.round('matchday', 3), ['Spain', 'Italy']);
    for (const matchId of [first, second, open]) {
      await pickScore(server.app, office.memberId, matchId, '2-1');
      await pickScore(server.app, family.memberId, matchId, '2-1');
    }
    await pickScore(server.app, graces, second, '3-1');
    await saveResult(keeper, first, '2-1');
    await saveResult(keeper, second, '1-0');
    await runsOf(first, 1);
    await runsOf(second, 1);

    await changeRules(ada, office, 'four_three_two');

    expect(await runsOfPool(office, 1)).toEqual([
      expect.objectContaining({ level: 'info', changed: true }),
    ]);
    expect(await pointsFor(first)).toEqual(['Ada: 4 for exact_score', 'Grace: 10 for exact_score']);
    expect(await pointsFor(second)).toEqual([
      'Ada: 3 for goal_difference',
      'Grace: 5 for outcome',
      'Grace: 2 for outcome',
    ]);
    expect(await pointsFor(open)).toEqual([]);
  });

  it('send a notice to the open pages of that pool, after the one of the change', async () => {
    const headers = await headersOf('edith@example.com', 'Edith');
    const pool = await makePool(callWith(headers), cup.season.id);
    const stream = await openStream(headers);

    await changeRules(callWith(headers), pool, 'simple');
    const news = await heard(stream, 2);

    expect(news.map((text) => JSON.parse(text) as unknown)).toEqual([
      { channel: `pool:${pool.id}`, changes: [{ type: 'pool.updated', id: pool.id }] },
      { channel: `pool:${pool.id}`, changes: [{ type: 'standings.updated', id: pool.id }] },
    ]);
    expect(await runsOfPool(pool, 1)).toEqual([expect.objectContaining({ changed: false })]);
  });

  it('are not counted for rules that are not saved after all', async () => {
    const pool = await makePool(ada, cup.season.id);

    const response = await whileRefused('pool_changes', () => putRules(ada, pool, 'simple'));

    expect(response.statusCode).toBe(500);
    expect(await read(ada, `/api/v1/pools/${pool.id}/rules`)).toEqual(readyMade.classic);
    expect(await jobsFor(pool.id)).toBe(0);
  });

  it('stay as they were when the count fails, follow with a later try, and only the last failure is an error, which saving the rules once more mends', async () => {
    const pool = await makePool(ada, cup.season.id);
    const matchId = await addPlayedMatch(cup);
    await pickScore(server.app, pool.memberId, matchId, '2-1');
    await saveResult(keeper, matchId, '2-1');
    await runsOf(matchId, 1);

    await whileRefused('ledger_lines', async () => {
      await changeRules(ada, pool, 'simple');
      await runsOfPool(pool, 1, 'pool.scoring_failed');
    });
    expect(await pointsFor(matchId)).toEqual(['Ada: 10 for exact_score']);

    await tryAgain(pool.id, 0);
    await runsOfPool(pool, 1);
    expect(await pointsFor(matchId)).toEqual(['Ada: 3 for exact_score']);

    const failures = await whileRefused('ledger_lines', async () => {
      await changeRules(ada, pool, 'classic');
      await runsOfPool(pool, 2, 'pool.scoring_failed');
      await tryAgain(pool.id, 9);
      return runsOfPool(pool, 3, 'pool.scoring_failed');
    });
    expect(failures).toEqual([
      expect.objectContaining({ level: 'warn', attempt: 1 }),
      expect.objectContaining({ level: 'warn', attempt: 1 }),
      expect.objectContaining({ level: 'error', attempt: 11 }),
    ]);
    expect(await pointsFor(matchId)).toEqual(['Ada: 3 for exact_score']);

    await changeRules(ada, pool, 'classic');
    await runsOfPool(pool, 2);
    expect(await pointsFor(matchId)).toEqual(['Ada: 10 for exact_score']);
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
    expect(await pointsFor(matchId)).toEqual([]);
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
    expect(await pointsFor(matchId)).toEqual(['Ada: 3 for exact_score']);
    expect(await pointsFor(other)).toEqual(['Ada: 3 for exact_score']);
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
