import { expectProblem } from '@zigordev/test/app';
import { eq } from 'drizzle-orm';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { addCup, type Cup } from '../../../test/cup.ts';
import { idOf, makePool, putInPools, read } from '../../../test/pools.ts';
import { type Call, keeperEmail, useSignedInApp } from '../../../test/signed-in.ts';
import { pools } from '../../db/schema.ts';
import type { Rules } from './schemas.ts';

const { server, signIn } = useSignedInApp();
const classic: Rules = { matchScores: { exactScore: 10, goalDifference: 0, outcome: 5 } };
const simple: Rules = { matchScores: { exactScore: 3, goalDifference: 0, outcome: 1 } };
const fourThreeTwo: Rules = { matchScores: { exactScore: 4, goalDifference: 3, outcome: 2 } };
let ada: Call;
let cup: Cup;

beforeAll(async () => {
  ada = await signIn('ada@example.com');
  cup = await addCup(await signIn(keeperEmail));
});

afterEach(async () => {
  await server.app.db.delete(pools);
});

function rulesOf(poolId: string): Promise<Rules> {
  return read<Rules>(ada, `/api/v1/pools/${poolId}/rules`);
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

  it('gives the classic points to a pool that names no set, and to one from before', async () => {
    const pool = await makePool(ada, cup.season.id);
    await putInPools(server.app, { userId: await idOf(ada), seasonId: cup.season.id, count: 1 });
    const [older] = await server.app.db
      .select({ id: pools.id })
      .from(pools)
      .where(eq(pools.shortId, 'full-1'));

    expect(await rulesOf(pool.id)).toEqual(classic);
    expect(await rulesOf(older?.id as string)).toEqual(classic);
  });

  it('gives what the pool itself keeps, and not what its set says', async () => {
    const pool = await makePool(ada, cup.season.id);
    const own: Rules = { matchScores: { exactScore: 7, goalDifference: 2, outcome: 1 } };
    await server.app.db.update(pools).set({ rules: own }).where(eq(pools.id, pool.id));

    expect(await rulesOf(pool.id)).toEqual(own);
  });
});
