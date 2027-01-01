import type { Database } from '@zigordev/events';
import { and, eq } from 'drizzle-orm';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { type Prediction, type StartedCup, startBracketCup } from '../../../test/bracket.ts';
import { clearMatchData, hoursAgo, inHours } from '../../../test/cup.ts';
import { whileOpen } from '../../../test/locks.ts';
import { type Ending, pickScore, putInPool, saveResult } from '../../../test/picks.ts';
import { makePool } from '../../../test/pools.ts';
import { type Call, keeperEmail, useSignedInApp } from '../../../test/signed-in.ts';
import { ledgerLines, matches, poolMembers, pools, stages, teams, users } from '../../db/schema.ts';
import { lockPool } from '../pools/lock.ts';
import type { Pool } from '../pools/schemas.ts';
import { readyMade } from '../rules/ready-made.ts';
import type { Rules } from '../rules/schemas.ts';
import { scoreMatch, scorePool, scoreSeason } from './service.ts';

const { server, signIn } = useSignedInApp();
const classic = readyMade.classic as Required<Rules>;
const adasBracket = {
  orders: {
    A: ['Spain', 'Italy', null, null],
    B: ['Germany', 'Hungary', null, null],
    C: ['Norway', 'Wales', null, null],
    D: ['Portugal', 'Greece', null, null],
  },
  winners: {
    25: 'Spain',
    26: 'Norway',
    27: 'Germany',
    28: 'Portugal',
    29: 'Spain',
    30: 'Portugal',
    31: 'Norway',
    32: 'Spain',
  },
} as const satisfies Prediction;
let keeper: Call;
let ada: Call;
let grace: Call;
let season: StartedCup;
let pool: Pool;

beforeAll(async () => {
  keeper = await signIn(keeperEmail);
  ada = await signIn('ada@example.com', 'Ada');
  grace = await signIn('grace@example.com', 'Grace');
});

beforeEach(async () => {
  season = await startBracketCup(keeper);
  pool = await makePool(ada, season.cup.season.id);
});

afterEach(async () => {
  await clearMatchData(server.app);
});

async function putRules(rules: Rules, { id }: Pool = pool): Promise<void> {
  await server.app.db.update(pools).set({ rules }).where(eq(pools.id, id));
}

function count(): ReturnType<typeof scoreSeason> {
  return scoreSeason(server.app.db, season.cup.season.id);
}

async function lines(): Promise<string[]> {
  const found = await server.app.db
    .select({
      name: users.name,
      matchId: ledgerLines.matchId,
      team: teams.nameEn,
      points: ledgerLines.points,
      rule: ledgerLines.rule,
    })
    .from(ledgerLines)
    .innerJoin(poolMembers, eq(poolMembers.id, ledgerLines.memberId))
    .innerJoin(users, eq(users.id, poolMembers.userId))
    .innerJoin(matches, eq(matches.id, ledgerLines.matchId))
    .leftJoin(teams, eq(teams.id, ledgerLines.teamId))
    .orderBy(users.name, matches.number, ledgerLines.points, teams.nameEn);
  return found.map(({ name, matchId, team, points, rule }) =>
    [
      `${name}: ${season.numberOf(matchId)}`,
      ...(team === null ? [] : [team]),
      `${points} for ${rule}`,
    ].join(' ')
  );
}

describe('the points of the brackets', () => {
  it('go to each team in the round that it reaches, more in its own match, also before it starts', async () => {
    await season.predict(ada, pool, adasBracket);
    await season.startAt(hoursAgo(1));
    await season.meet(25, ['Spain', 'Scotland'], inHours(1));
    await season.meet(26, ['Wales', 'Greece'], inHours(2));
    await season.meet(28, ['Portugal', 'Norway'], inHours(3));
    await season.meet(29, ['Wales', 'Spain'], inHours(4));
    await season.meet(32, ['Spain', 'Italy'], inHours(5));

    expect(await count()).toEqual({ pools: 1, changed: 1 });

    expect(await lines()).toEqual([
      'Ada: 25 Spain 6 for exact_match',
      'Ada: 26 Wales 3 for right_round',
      'Ada: 26 Greece 6 for exact_match',
      'Ada: 28 Norway 3 for right_round',
      'Ada: 28 Portugal 6 for exact_match',
      'Ada: 29 Spain 8 for exact_match',
      'Ada: 32 Spain 10 for exact_match',
    ]);
    expect(await count()).toEqual({ pools: 1, changed: 0 });
  });

  it.each<[string, string, Ending, readonly string[]]>([
    ['after 90 minutes', '2-1', {}, ['Ada: 32 Spain 15 for champion']],
    ['after extra time', '1-1', { extraTime: '1-2' }, []],
    [
      'on penalties',
      '1-1',
      { extraTime: '1-1', shootOut: '4-2' },
      ['Ada: 32 Spain 15 for champion'],
    ],
    ['on penalties without extra time', '0-0', { shootOut: '2-4' }, []],
  ])('go to the champion, however the final is won: %s', async (_, ninety, ending, champion) => {
    await season.predict(ada, pool, adasBracket);
    await season.startAt(hoursAgo(9));
    await saveResult(keeper, await season.meet(32, ['Spain', 'Malta']), ninety, ending);

    await count();

    expect(await lines()).toEqual(['Ada: 32 Spain 10 for exact_match', ...champion]);
  });

  it('go to who wins the match for third place, and not to who only plays it', async () => {
    await season.predict(ada, pool, adasBracket);
    await season.startAt(hoursAgo(9));
    const matchId = await season.meet(31, ['Germany', 'Norway']);
    await count();
    expect(await lines()).toEqual([]);

    await saveResult(keeper, matchId, '0-1');
    await count();

    expect(await lines()).toEqual(['Ada: 31 Norway 5 for third_place']);
  });

  it('are those of each person, by the rules of each pool that plays it', async () => {
    const family = await makePool(grace, season.cup.season.id, 'Family');
    await makePool(grace, season.cup.season.id, 'Scores only', 'simple');
    await putInPool(server.app, grace, pool);
    const semiFinals = { exactMatch: 0, rightRound: 1 };
    await putRules({ ...classic, bracket: { ...classic.bracket, semiFinals } }, family);
    await season.predict(ada, pool, adasBracket);
    await season.predict(grace, pool, { ...adasBracket, winners: { 25: 'Hungary', 27: 'Italy' } });
    await season.predict(grace, family, adasBracket);
    await season.startAt(hoursAgo(1));
    await season.meet(29, ['Spain', null]);
    await season.meet(30, ['Italy', null]);

    expect(await count()).toEqual({ pools: 3, changed: 2 });

    expect(await lines()).toEqual([
      'Ada: 29 Spain 8 for exact_match',
      'Grace: 29 Spain 1 for right_round',
      'Grace: 30 Italy 8 for exact_match',
    ]);
  });

  it('leave out whoever picked nothing, and count as far as somebody came', async () => {
    await putInPool(server.app, grace, pool);
    await season.predict(ada, pool, { orders: { A: ['Spain', null, null, null] } });
    await season.startAt(hoursAgo(1));
    await season.meet(25, ['Spain', 'Hungary']);
    await season.meet(29, ['Spain', 'Norway']);

    await count();

    expect(await lines()).toEqual(['Ada: 25 Spain 6 for exact_match']);
  });

  it('wait until the brackets lock, and go when they open again', async () => {
    await season.predict(ada, pool, adasBracket);
    await season.meet(25, ['Spain', 'Hungary'], inHours(600));

    expect(await count()).toEqual({ pools: 1, changed: 0 });
    expect(await lines()).toEqual([]);

    await season.startAt(hoursAgo(1));
    await count();
    expect(await lines()).toHaveLength(2);

    await season.startAt(inHours(1));
    expect(await count()).toEqual({ pools: 1, changed: 1 });
    expect(await lines()).toEqual([]);
  });

  it('follow the keeper, and stay as they were while a place of the tree is missing', async () => {
    await season.predict(ada, pool, adasBracket);
    await season.startAt(hoursAgo(1));
    await season.meet(25, ['Spain', 'Scotland']);
    await count();
    const before = ['Ada: 25 Spain 6 for exact_match'];
    expect(await lines()).toEqual(before);

    await season.change(season.match(25), { number: null });
    await season.meet(25, ['Italy', 'Hungary']);
    expect(await count()).toEqual({ pools: 1, changed: 0 });
    expect(await lines()).toEqual(before);

    await season.change(season.match(25), { number: 25 });
    expect(await count()).toEqual({ pools: 1, changed: 1 });
    expect(await lines()).toEqual([
      'Ada: 25 Italy 3 for right_round',
      'Ada: 25 Hungary 6 for exact_match',
    ]);
  });

  it('go when the pool stops playing the bracket, and come back with it', async () => {
    const { db } = server.app;
    await season.predict(ada, pool, adasBracket);
    await season.startAt(hoursAgo(1));
    await season.meet(30, ['Germany', 'Malta']);
    await count();
    const before = ['Ada: 30 Germany 8 for exact_match'];
    expect(await lines()).toEqual(before);

    await putRules(readyMade.simple);
    expect(await scorePool(db, pool.id)).toEqual({ changed: true });
    expect(await lines()).toEqual([]);

    await putRules(classic);
    expect(await scorePool(db, pool.id)).toEqual({ changed: true });
    expect(await lines()).toEqual(before);
  });

  it('leave out the first round of a season without groups, whose teams everybody knows', async () => {
    const table = and(eq(stages.seasonId, season.cup.season.id), eq(stages.kind, 'table'));
    await server.app.db.delete(stages).where(table);
    for (const [number, home, away] of [
      [25, 'Spain', 'Germany'],
      [26, 'Norway', 'Portugal'],
      [27, 'Italy', 'Malta'],
      [28, 'Wales', 'Greece'],
    ] as const) {
      await season.change(season.match(number), { homeOrigin: null, awayOrigin: null });
      await season.meet(number, [home, away], inHours(1));
    }
    await season.predict(ada, pool, { winners: { 25: 'Spain', 26: 'Portugal', 29: 'Portugal' } });
    await season.meet(25, ['Spain', 'Germany']);
    await season.meet(29, ['Spain', 'Norway'], inHours(20));

    await count();

    expect(await lines()).toEqual(['Ada: 29 Spain 8 for exact_match']);
  });
});

describe('counting the brackets', () => {
  beforeEach(async () => {
    await season.predict(ada, pool, adasBracket);
    await season.startAt(hoursAgo(9));
  });

  it('goes with the score of a match, and neither touches the lines of the other', async () => {
    const { db } = server.app;
    const semiFinal = await season.meet(29, ['Spain', 'Malta']);
    const final = await season.meet(32, ['Italy', 'Portugal']);
    for (const matchId of [semiFinal, final]) {
      await pickScore(server.app, pool.memberId, matchId, '2-1');
      await saveResult(keeper, matchId, '2-1');
    }
    const ofSpain = 'Ada: 29 Spain 8 for exact_match';
    const ofPortugal = 'Ada: 32 Portugal 10 for exact_match';
    const ofTheSemiFinal = 'Ada: 29 10 for exact_score';

    expect(await count()).toEqual({ pools: 1, changed: 1 });
    expect(await lines()).toEqual([ofSpain, ofPortugal]);

    expect(await scoreMatch(db, semiFinal)).toEqual({ pools: 1, changed: 1 });
    expect(await lines()).toEqual([ofSpain, ofTheSemiFinal, ofPortugal]);

    await scoreMatch(db, final);
    expect(await lines()).toHaveLength(4);
    for (const again of [count, () => scoreMatch(db, final), () => scoreMatch(db, semiFinal)]) {
      expect(await again()).toEqual({ pools: 1, changed: 0 });
    }

    expect((await keeper('DELETE', `/api/v1/matches/${final}/result`)).statusCode).toBe(204);
    await scoreMatch(db, final);
    expect(await lines()).toEqual([ofSpain, ofTheSemiFinal, ofPortugal]);
  });

  it.each<[string, (tx: Database) => Promise<unknown>, readonly string[]]>([
    [
      'a match',
      async (tx) => tx.delete(matches).where(eq(matches.id, season.match(25).id)),
      ['Ada: 26 Norway 6 for exact_match'],
    ],
    [
      'a team',
      async (tx) => tx.delete(teams).where(eq(teams.id, season.cup.team('Scotland').id)),
      ['Ada: 25 Hungary 6 for exact_match', 'Ada: 26 Norway 6 for exact_match'],
    ],
  ])('waits for the keeper who takes %s away, and keeps the rest', async (_, before, left) => {
    await season.meet(25, [null, 'Hungary']);
    await season.meet(26, ['Norway', null]);
    await count();
    await season.meet(25, ['Spain', 'Hungary']);

    const [counted] = await whileOpen(server.app, { before, calls: [count] });

    expect(counted).toEqual({ pools: 1, changed: 0 });
    expect(await lines()).toEqual(left);
  });

  it('comes out the same when several counts meet', async () => {
    const { db } = server.app;
    const matchId = await season.meet(32, ['Spain', 'Malta']);
    await saveResult(keeper, matchId, '1-0');

    const counts = await whileOpen(server.app, {
      before: (tx) => lockPool(tx, eq(pools.id, pool.id)),
      calls: [count, () => scoreMatch(db, matchId), count],
    });

    expect(counts.map((one) => one.changed).sort()).toEqual([0, 0, 1]);
    expect(await lines()).toEqual([
      'Ada: 32 Spain 10 for exact_match',
      'Ada: 32 Spain 15 for champion',
    ]);
  });

  it('goes on without a pool that ends at the same moment', async () => {
    const staying = await makePool(grace, season.cup.season.id);
    await season.meet(32, ['Spain', 'Malta']);

    const [counted] = await whileOpen(server.app, {
      before: (tx) => tx.delete(pools).where(eq(pools.id, pool.id)),
      calls: [count],
    });

    expect(counted).toEqual({ pools: 2, changed: 0 });
    expect(await server.app.db.select({ id: pools.id }).from(pools)).toEqual([{ id: staying.id }]);
  });
});

describe('a line of the ledger', () => {
  it('names a team for the bracket and none for a score, and stands there once', async () => {
    const spain = season.cup.team('Spain').id;
    const germany = season.cup.team('Germany').id;
    const add = (line: Pick<typeof ledgerLines.$inferInsert, 'rule' | 'teamId'>) =>
      server.app.db
        .insert(ledgerLines)
        .values({ memberId: pool.memberId, matchId: season.match(32).id, points: 5, ...line });
    const refusedBy = (constraint: string) => ({ cause: { constraint } });
    const twice = refusedBy('ledger_lines_member_id_match_id_rule_team_id_key');

    for (const line of [{ rule: 'champion' }, { rule: 'outcome', teamId: spain }] as const) {
      await expect(add(line)).rejects.toMatchObject(refusedBy('ledger_lines_team_kept'));
    }
    await add({ rule: 'outcome' });
    await expect(add({ rule: 'outcome' })).rejects.toMatchObject(twice);
    await add({ rule: 'exact_match', teamId: spain });
    await add({ rule: 'exact_match', teamId: germany });
    await add({ rule: 'champion', teamId: spain });
    await expect(add({ rule: 'exact_match', teamId: spain })).rejects.toMatchObject(twice);
    expect(await lines()).toHaveLength(4);
  });
});
