import { sql } from 'drizzle-orm';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { type StartedCup, startBracketCup } from '../../../test/bracket.ts';
import {
  addCup,
  addPlayedMatch,
  type Cup,
  clearMatchData,
  hoursAgo,
  inHours,
} from '../../../test/cup.ts';
import { untilCounted } from '../../../test/jobs.ts';
import { pointsFor } from '../../../test/ledger.ts';
import { pickScore, putInPool, putResult, saveResult } from '../../../test/picks.ts';
import { makePool, read } from '../../../test/pools.ts';
import { type Call, keeperEmail, useSignedInApp } from '../../../test/signed-in.ts';
import { heard, untilQuiet, useStreams } from '../../../test/streams.ts';
import type { Pool } from '../pools/schemas.ts';
import { readyMade } from '../rules/ready-made.ts';
import type { RuleSetId } from '../rules/schemas.ts';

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
      const runs = logs
        .find(event)
        .filter(({ matchId, seasonId, poolId }) => id === (matchId ?? seasonId ?? poolId));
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
  table: 'results' | 'pool_changes' | 'ledger_lines' | 'matches',
  act: () => Promise<Answer>
): Promise<Answer> {
  const { db } = server.app;
  await db.execute(sql`
    CREATE FUNCTION refuse() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE 'refused'; END $$;
    CREATE CONSTRAINT TRIGGER refused AFTER INSERT OR UPDATE ON ${sql.identifier(table)}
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
      WHERE state = 'retry' AND ${id} IN (data->>'matchId', data->>'poolId', data->>'seasonId')
    `);
    expect(rowCount).toBe(1);
  });
}

async function jobsFor(id: string): Promise<unknown> {
  const { rows } = await server.app.db.execute(
    sql`SELECT count(*)::int AS jobs FROM pgboss.job WHERE ${id} IN (data->>'matchId', data->>'poolId', data->>'seasonId')`
  );
  return rows[0]?.jobs;
}

function putRules(admin: Call, { id }: Pool, set: RuleSetId) {
  return admin('PUT', `/api/v1/pools/${id}/rules`, readyMade[set]);
}

async function changeRules(...change: Parameters<typeof putRules>): Promise<void> {
  expect((await putRules(...change)).statusCode).toBe(200);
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
    expect(await pointsFor(server.app, matchId)).toEqual([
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
    expect(await pointsFor(server.app, matchId)).toEqual(['Ada: 10 for exact_score']);

    await saveResult(keeper, matchId, '3-0');
    await runsOf(matchId, 3);

    expect(await pointsFor(server.app, matchId)).toEqual(['Ada: 5 for outcome']);

    await keeper('DELETE', `/api/v1/matches/${matchId}/result`);
    await runsOf(matchId, 4);

    expect(await pointsFor(server.app, matchId)).toEqual([]);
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

    expect(await pointsFor(server.app, matchId)).toEqual(expected);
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

    expect(await pointsFor(server.app, matchId)).toEqual(['Grace: 5 for outcome']);

    await setRules({ matchScores: { exactScore: 7, goalDifference: 0, outcome: 1 } });
    await tryAgain(matchId, 0);

    expect(await runsOf(matchId, 1)).toEqual([expect.objectContaining({ pools: 2, changed: 1 })]);
    expect(await pointsFor(server.app, matchId)).toEqual([
      'Ada: 7 for exact_score',
      'Grace: 5 for outcome',
    ]);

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
    expect(await pointsFor(server.app, first)).toEqual([
      'Ada: 4 for exact_score',
      'Grace: 10 for exact_score',
    ]);
    expect(await pointsFor(server.app, second)).toEqual([
      'Ada: 3 for goal_difference',
      'Grace: 5 for outcome',
      'Grace: 2 for outcome',
    ]);
    expect(await pointsFor(server.app, open)).toEqual([]);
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
    expect(await pointsFor(server.app, matchId)).toEqual(['Ada: 10 for exact_score']);

    await tryAgain(pool.id, 0);
    await runsOfPool(pool, 1);
    expect(await pointsFor(server.app, matchId)).toEqual(['Ada: 3 for exact_score']);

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
    expect(await pointsFor(server.app, matchId)).toEqual(['Ada: 3 for exact_score']);

    await changeRules(ada, pool, 'classic');
    await runsOfPool(pool, 2);
    expect(await pointsFor(server.app, matchId)).toEqual(['Ada: 10 for exact_score']);
  });
});

describe('the points of the brackets of a season', () => {
  let season: StartedCup;
  let seasonId: string;
  let headers: Readonly<Record<string, string>>;
  let pool: Pool;

  beforeEach(async () => {
    season = await startBracketCup(keeper, '2032');
    seasonId = season.cup.season.id;
    headers = await headersOf('edith@example.com', 'Edith');
    pool = await makePool(callWith(headers), seasonId);
    await season.predict(callWith(headers), pool, {
      orders: { A: ['Spain', null, null, null] },
    });
    await season.startAt(hoursAgo(9));
    await untilCounted(server.app);
  });

  async function runsWhile(act: () => Promise<unknown>): Promise<unknown[]> {
    const before = logs.find('season.scored').length;
    await act();
    await untilCounted(server.app);
    return logs.find('season.scored').slice(before);
  }

  it('follow what the keeper changes, and only a pool whose points change hears of it', async () => {
    await makePool(ada, seasonId, 'Empty');
    const stream = await openStream(headers);
    const quarterFinal = season.match(25);
    const ofSeason = { channel: `season:${seasonId}`, changes: [expect.anything()] };

    const runs = await runsWhile(() => season.meet(25, ['Spain', null], inHours(5)));

    expect(runs).toEqual([
      expect.objectContaining({ level: 'info', seasonId, pools: 2, changed: 1 }),
    ]);
    expect(await pointsFor(server.app, quarterFinal.id)).toEqual(['Edith: 6 for exact_match']);
    expect((await heard(stream, 2)).map((text) => JSON.parse(text) as unknown)).toEqual([
      ofSeason,
      {
        channel: `pool:${pool.id}`,
        changes: [{ type: 'standings.updated', id: pool.id }],
      },
    ]);

    const later = await runsWhile(() => season.meet(25, ['Spain', null], inHours(6)));

    expect(later).toEqual([expect.objectContaining({ pools: 2, changed: 0 })]);
    await untilQuiet();
    expect(stream.news()).toHaveLength(3);
  });

  it('are counted once after each change of its matches and its teams', async () => {
    const { cup: large } = season;
    const { id: teamId } = large.team('Malta');
    const names = { en: 'Andorra', es: 'Andorra' };
    const url = `/api/v1/teams/${teamId}`;
    const { groupId } = large.team('Greece');

    for (const act of [
      () => large.save(large.planned(large.round('matchday', 2), ['Italy', 'Albania'], inHours(1))),
      () => season.change(season.match(32), { kickOff: inHours(900) }),
      () => keeper('DELETE', `/api/v1/matches/${season.match(31).id}`),
      () => keeper('PATCH', url, { names }),
      () => keeper('DELETE', url),
      () => keeper('POST', `/api/v1/seasons/${seasonId}/teams`, { teams: [{ groupId, names }] }),
    ]) {
      expect(await runsWhile(act)).toHaveLength(1);
    }
  });

  it('are not counted for a change that is not saved after all', async () => {
    const jobs = await jobsFor(seasonId);

    const answer = await whileRefused('matches', () =>
      keeper('PATCH', `/api/v1/matches/${season.match(25).id}`, { kickOff: inHours(5) })
    );

    expect(answer.statusCode).toBe(500);
    expect(await jobsFor(seasonId)).toBe(jobs);
  });

  it('come with a later try when the count fails', async () => {
    const { id } = season.match(25);

    await whileRefused('ledger_lines', async () => {
      await season.meet(25, ['Spain', null]);
      expect(await runsOf(seasonId, 1, 'season.scoring_failed')).toEqual([
        expect.objectContaining({ level: 'warn', attempt: 1, poolId: pool.id }),
      ]);
    });
    expect(await pointsFor(server.app, id)).toEqual([]);

    await tryAgain(seasonId, 0);
    await untilCounted(server.app);
    expect(await pointsFor(server.app, id)).toEqual(['Edith: 6 for exact_match']);
  });
});
