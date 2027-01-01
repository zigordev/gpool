import type { FieldError } from '@zigordev/api';
import { expectProblem } from '@zigordev/test/app';
import { eq, sql } from 'drizzle-orm';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { addCup, addLeague, type Cup } from '../../../test/cup.ts';
import { putInPool } from '../../../test/picks.ts';
import { idOf, type List, makePool, putInPools, read } from '../../../test/pools.ts';
import { type Call, keeperEmail, useSignedInApp } from '../../../test/signed-in.ts';
import { heard, useStreams } from '../../../test/streams.ts';
import { poolChanges, pools } from '../../db/schema.ts';
import type { Pool, PoolChange } from '../pools/schemas.ts';
import type { SeasonDetail } from '../seasons/schemas.ts';
import type { BracketPoints, Rules } from './schemas.ts';

const { server, logs, nobody, callWith, headersOf, signIn } = useSignedInApp();
const openStream = useStreams(server);
const scoresOnly: Rules = { matchScores: { exactScore: 10, goalDifference: 0, outcome: 5 } };
const bracket: BracketPoints = {
  roundOf32: { exactMatch: 2, rightRound: 1 },
  roundOf16: { exactMatch: 4, rightRound: 2 },
  quarterFinals: { exactMatch: 6, rightRound: 3 },
  semiFinals: { exactMatch: 8, rightRound: 4 },
  final: 10,
  champion: 15,
  thirdPlace: 5,
};
const classic: Rules = { ...scoresOnly, bracket };
const simple: Rules = { matchScores: { exactScore: 3, goalDifference: 0, outcome: 1 } };
const fourThreeTwo: Rules = { matchScores: { exactScore: 4, goalDifference: 3, outcome: 2 } };
const own: Rules = {
  matchScores: { exactScore: 7, goalDifference: 2, outcome: 1 },
  bracket: { ...bracket, semiFinals: { exactMatch: 9, rightRound: 0 }, champion: 30 },
};
let ada: Call;
let grace: Call;
let gracesHeaders: Readonly<Record<string, string>>;
let cup: Cup;
let league: SeasonDetail;

beforeAll(async () => {
  const keeper = await signIn(keeperEmail);
  ada = await signIn('ada@example.com');
  gracesHeaders = await headersOf('grace@example.com', 'Grace Hopper');
  grace = callWith(gracesHeaders);
  cup = await addCup(keeper);
  league = await addLeague(server.app, keeper);
});

afterEach(async () => {
  await server.app.db.delete(pools);
});

function rulesOf(poolId: string): Promise<Rules> {
  return read<Rules>(ada, `/api/v1/pools/${poolId}/rules`);
}

function save(person: Call, { id }: Pick<Pool, 'id'>, rules: unknown) {
  return person('PUT', `/api/v1/pools/${id}/rules`, rules);
}

async function changesOf({ id }: Pool): Promise<PoolChange[]> {
  return (await read<List<PoolChange>>(ada, `/api/v1/pools/${id}/changes`)).items;
}

function flawsIn(answer: Awaited<ReturnType<Call>>): string[] {
  const { params } = expectProblem(answer, { status: 400, code: 'request.invalid' });
  return (params.errors as FieldError[]).map(({ pointer, code }) => `${pointer} ${code}`);
}

async function jobsFor({ id }: Pool): Promise<unknown> {
  const { rows } = await server.app.db.execute(
    sql`SELECT count(*)::int AS jobs FROM pgboss.job WHERE data->>'poolId' = ${id}`
  );
  return rows[0]?.jobs;
}

describe('GET /api/v1/rule-sets', () => {
  it('lists the ready-made sets with what each one gives', async () => {
    expect(await read(ada, '/api/v1/rule-sets')).toEqual({
      items: [
        { id: 'classic', rules: classic },
        { id: 'simple', rules: simple },
        { id: 'four_three_two', rules: fourThreeTwo },
      ],
    });
  });

  it('answers 400 to a parameter it does not know', async () => {
    expectProblem(await ada('GET', '/api/v1/rule-sets?sort=name'), {
      status: 400,
      code: 'request.invalid',
    });
  });
});

describe('GET /api/v1/pools/{poolId}/rules', () => {
  it.each([
    ['classic', classic],
    ['simple', simple],
    ['four_three_two', fourThreeTwo],
  ] as const)('gives the points of the set %s to a pool made from it', async (ruleSet, rules) => {
    const pool = await makePool(ada, cup.season.id, 'Office pool', ruleSet);

    expect(await rulesOf(pool.id)).toEqual(rules);
  });

  it('gives the classic points to a pool that names no set, and only those of the scores to one from before the brackets', async () => {
    const pool = await makePool(ada, cup.season.id);
    await putInPools(server.app, { userId: await idOf(ada), seasonId: cup.season.id, count: 1 });
    const [older] = await server.app.db
      .select({ id: pools.id })
      .from(pools)
      .where(eq(pools.shortId, 'full-1'));

    expect(await rulesOf(pool.id)).toEqual(classic);
    expect(await rulesOf(older?.id as string)).toEqual(scoresOnly);
  });

  it('leaves out the bracket in a league, where nobody is knocked out', async () => {
    const pool = await makePool(ada, league.id, 'League', 'classic');

    expect(await rulesOf(pool.id)).toEqual(scoresOnly);
  });

  it('gives what the pool itself keeps, and not what its set says', async () => {
    const pool = await makePool(ada, cup.season.id);
    await server.app.db.update(pools).set({ rules: own }).where(eq(pools.id, pool.id));

    expect(await rulesOf(pool.id)).toEqual(own);
  });
});

describe('PUT /api/v1/pools/{poolId}/rules', () => {
  it('gives the pool other points, says so in History and tells its open pages', async () => {
    const pool = await makePool(ada, cup.season.id);
    const another = await makePool(ada, cup.season.id, 'Family');
    await putInPool(server.app, grace, pool);
    const page = await openStream(gracesHeaders);

    const response = await save(ada, pool, own);
    const [news] = await heard(page, 1);

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual(own);
    expect(await rulesOf(pool.id)).toEqual(own);
    expect(await rulesOf(another.id)).toEqual(classic);
    expect(JSON.parse(news as string)).toEqual({
      channel: `pool:${pool.id}`,
      changes: [{ type: 'pool.updated', id: pool.id }],
    });
    expect((await changesOf(pool))[0]).toEqual({
      id: expect.any(String),
      kind: 'rules_changed',
      by: 'Ada Lovelace',
      about: null,
      rules: { before: classic, after: own },
      name: null,
      memberLimit: null,
      picksLock: null,
      createdAt: expect.stringMatching(/Z$/),
    });
    expect(logs.find('pool.rules_changed')).toEqual([expect.objectContaining({ poolId: pool.id })]);
    expect(await jobsFor(pool)).toBe(1);
  });

  it('changes nothing for the rules that the pool has, and counts its points once more', async () => {
    const pool = await makePool(ada, cup.season.id);
    const lines = logs.find('pool.rules_changed').length;

    const { roundOf32, ...others } = bracket;
    const response = await save(ada, pool, {
      bracket: { ...others, roundOf32 },
      matchScores: { outcome: 5, goalDifference: 0, exactScore: 10 },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual(classic);
    expect(await read<Pool>(ada, `/api/v1/pools/${pool.id}`)).toEqual(pool);
    expect(await changesOf(pool)).toHaveLength(1);
    expect(await jobsFor(pool)).toBe(1);
    expect(logs.find('pool.rules_changed')).toHaveLength(lines);
  });

  it('switches the bracket off and on again, with both in History', async () => {
    const pool = await makePool(ada, cup.season.id);

    expect((await save(ada, pool, scoresOnly)).json()).toEqual(scoresOnly);
    expect((await read<Pool>(ada, `/api/v1/pools/${pool.id}`)).games).toEqual(['match_scores']);
    expect((await save(ada, pool, classic)).json()).toEqual(classic);

    expect((await changesOf(pool)).slice(0, 2).map(({ rules }) => rules)).toEqual([
      { before: scoresOnly, after: classic },
      { before: classic, after: scoresOnly },
    ]);
  });

  it('is for the admins of the pool only', async () => {
    const pool = await makePool(ada, cup.season.id);

    expectProblem(await save(nobody, pool, own), { status: 401, code: 'auth.unauthenticated' });
    expectProblem(await save(grace, pool, own), { status: 404, code: 'pool.not_found' });
    await putInPool(server.app, grace, pool);
    expectProblem(await save(grace, pool, own), { status: 403, code: 'auth.forbidden' });
    expect(await rulesOf(pool.id)).toEqual(classic);
    expect(await changesOf(pool)).toHaveLength(1);
  });

  it('answers 400 and names every invalid field', async () => {
    const pool = await makePool(ada, cup.season.id);

    const wrong = await save(ada, pool, {
      matchScores: { exactScore: 100, goalDifference: -1, outcome: 1.5, corners: 3 },
      prizes: {},
    });
    const missing = await save(ada, pool, { matchScores: { exactScore: 5 } });
    const wrongInBracket = await save(ada, pool, {
      ...scoresOnly,
      bracket: {
        ...bracket,
        roundOf32: { exactMatch: 100, rightRound: -1, winner: 3 },
        final: '10',
        prizes: 5,
      },
    });
    const missingInBracket = await save(ada, pool, {
      ...scoresOnly,
      bracket: { roundOf32: {}, final: 1, champion: 1, thirdPlace: 1 },
    });

    const pointers = [wrong, missing, wrongInBracket, missingInBracket].map((answer) =>
      flawsIn(answer)
        .map((flaw) => flaw.split(' ')[0])
        .sort()
    );
    expect(pointers).toEqual([
      [
        '/matchScores/corners',
        '/matchScores/exactScore',
        '/matchScores/goalDifference',
        '/matchScores/outcome',
        '/prizes',
      ],
      ['/matchScores/goalDifference', '/matchScores/outcome'],
      [
        '/bracket/final',
        '/bracket/prizes',
        '/bracket/roundOf32/exactMatch',
        '/bracket/roundOf32/rightRound',
        '/bracket/roundOf32/winner',
      ],
      [
        '/bracket/quarterFinals',
        '/bracket/roundOf16',
        '/bracket/roundOf32/exactMatch',
        '/bracket/roundOf32/rightRound',
        '/bracket/semiFinals',
      ],
    ]);
    expect(await rulesOf(pool.id)).toEqual(classic);
  });

  it('answers 400 to rules that no pool can play by', async () => {
    const pool = await makePool(ada, cup.season.id);

    const answer = await save(ada, pool, {
      matchScores: { exactScore: 3, goalDifference: 0, outcome: 5 },
    });

    const { params } = expectProblem(answer, { status: 400, code: 'request.invalid' });
    expect(params.errors).toEqual([
      {
        in: 'body',
        pointer: '/matchScores/exactScore',
        code: 'less_than_easier',
        detail: 'gives less than a line that is easier to reach',
      },
    ]);
    expect(await rulesOf(pool.id)).toEqual(classic);
  });

  it('answers 400 to a bracket that no pool of this season can play', async () => {
    const inLeague = await makePool(ada, league.id, 'League');
    const pool = await makePool(ada, cup.season.id);
    const nothing = { exactMatch: 0, rightRound: 0 };
    const onlyRoundOf32 = {
      ...bracket,
      roundOf16: nothing,
      quarterFinals: nothing,
      semiFinals: nothing,
      final: 0,
      champion: 0,
      thirdPlace: 0,
    };
    const upsideDown = { ...bracket, semiFinals: { exactMatch: 4, rightRound: 8 } };

    expect(flawsIn(await save(ada, inLeague, classic))).toEqual(['/bracket not_in_season']);
    for (const [flawed, flaws] of [
      [onlyRoundOf32, ['/bracket nothing_given']],
      [upsideDown, ['/bracket/semiFinals/exactMatch less_than_easier']],
    ] as const) {
      expect(flawsIn(await save(ada, pool, { ...scoresOnly, bracket: flawed }))).toEqual(flaws);
    }
    expect(await rulesOf(inLeague.id)).toEqual(scoresOnly);
    expect(await rulesOf(pool.id)).toEqual(classic);
  });
});

describe('a line of History', () => {
  it('keeps the rules when they changed, and only then', async () => {
    const pool = await makePool(ada, cup.season.id);
    const add = (line: Pick<typeof poolChanges.$inferInsert, 'kind' | 'rules'>) =>
      server.app.db.insert(poolChanges).values({ poolId: pool.id, ...line });
    const refused = { cause: { constraint: 'pool_changes_rules_kept' } };

    await expect(add({ kind: 'rules_changed' })).rejects.toMatchObject(refused);
    await expect(
      add({ kind: 'link_replaced', rules: { before: classic, after: own } })
    ).rejects.toMatchObject(refused);
  });
});
