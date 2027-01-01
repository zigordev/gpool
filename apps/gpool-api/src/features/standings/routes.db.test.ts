import { eq, sql } from 'drizzle-orm';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startBracketCup } from '../../../test/bracket.ts';
import {
  addCup,
  addPlayedMatch,
  type Cup,
  clearMatchData,
  hoursAgo,
  inHours,
} from '../../../test/cup.ts';
import { whileOpen } from '../../../test/locks.ts';
import { addResult, pickScore, putInPool } from '../../../test/picks.ts';
import { makePool, read } from '../../../test/pools.ts';
import { type Call, keeperEmail, useSignedInApp } from '../../../test/signed-in.ts';
import { results } from '../../db/schema.ts';
import type { Pool } from '../pools/schemas.ts';
import { readyMade } from '../rules/ready-made.ts';
import { scoreMatch, scoreSeason } from '../scoring/service.ts';
import type { MovedStanding, Standing, Standings } from './schemas.ts';

const { server, signIn } = useSignedInApp();
let keeper: Call;
let ada: Call;
let grace: Call;
let mary: Call;
let cup: Cup;

beforeAll(async () => {
  keeper = await signIn(keeperEmail);
  ada = await signIn('ada@example.com', 'Ada');
  grace = await signIn('grace@example.com', 'Grace');
  mary = await signIn('mary@example.com', 'Mary');
});

beforeEach(async () => {
  cup = await addCup(keeper);
});

afterEach(async () => {
  await clearMatchData(server.app);
});

function standingsFor(person: Call, { id }: Pool): Promise<Standings> {
  return read<Standings>(person, `/api/v1/pools/${id}/standings`);
}

function linesOf(members: readonly Standing[] | undefined): string[] | undefined {
  return members?.map(({ position, name, points }) => `${position} ${name} ${points}`);
}

function movesOf(members: readonly MovedStanding[]): string[] {
  return members.map(({ name, movement }) => `${name} ${movement}`);
}

async function end(matchId: string, text: string): Promise<void> {
  await addResult(server.app, matchId, text);
  await scoreMatch(server.app.db, matchId);
}

describe('GET /api/v1/pools/{poolId}/standings', () => {
  it('puts everyone first before the first result, whoever joined first at the top', async () => {
    const pool = await makePool(ada, cup.season.id);
    const graceId = await putInPool(server.app, grace, pool);
    const matchId = await addPlayedMatch(cup);
    await pickScore(server.app, pool.memberId, matchId, '2-1');
    const nothing = {
      position: 1,
      points: 0,
      matchScores: { points: 0, exactScore: 0, goalDifference: 0, outcome: 0 },
      bracket: { points: 0 },
      movement: null,
    };

    expect(await standingsFor(grace, pool)).toEqual({
      members: [
        { id: pool.memberId, name: 'Ada', you: false, ...nothing },
        { id: graceId, name: 'Grace', you: true, ...nothing },
      ],
      latestRound: null,
    });
  });

  it('adds up the matches, and gives the latest round with a result apart', async () => {
    const pool = await makePool(ada, cup.season.id, 'Office pool', 'four_three_two');
    const graceId = await putInPool(server.app, grace, pool);
    const maryId = await putInPool(server.app, mary, pool);
    const secondDay = cup.round('matchday', 2);
    const first = await addPlayedMatch(cup);
    const second = await addPlayedMatch(cup, secondDay, ['Spain', 'Italy']);
    const next = await addPlayedMatch(cup, cup.round('matchday', 3), ['Spain', 'Albania']);
    await pickScore(server.app, pool.memberId, first, '2-1');
    await pickScore(server.app, pool.memberId, second, '1-0');
    await pickScore(server.app, graceId, first, '1-0');
    await pickScore(server.app, graceId, second, '2-0');
    await pickScore(server.app, maryId, first, '0-0');
    await pickScore(server.app, maryId, next, '1-0');

    await end(first, '2-1');
    expect(movesOf((await standingsFor(ada, pool)).members)).toEqual([
      'Ada null',
      'Grace null',
      'Mary null',
    ]);
    await end(second, '2-0');

    const standings = await standingsFor(ada, pool);
    expect(standings.members).toEqual([
      {
        id: graceId,
        name: 'Grace',
        you: false,
        position: 1,
        points: 7,
        matchScores: { points: 7, exactScore: 1, goalDifference: 1, outcome: 0 },
        bracket: null,
        movement: 1,
      },
      {
        id: pool.memberId,
        name: 'Ada',
        you: true,
        position: 2,
        points: 6,
        matchScores: { points: 6, exactScore: 1, goalDifference: 0, outcome: 1 },
        bracket: null,
        movement: -1,
      },
      {
        id: maryId,
        name: 'Mary',
        you: false,
        position: 3,
        points: 0,
        matchScores: { points: 0, exactScore: 0, goalDifference: 0, outcome: 0 },
        bracket: null,
        movement: 0,
      },
    ]);
    expect(standings.latestRound).toMatchObject({
      id: secondDay,
      kind: 'matchday',
      position: 2,
    });
    expect(linesOf(standings.latestRound?.members)).toEqual(['1 Grace 4', '2 Ada 2', '3 Mary 0']);
  });

  it('adds what the brackets gave, each team in the round that it reached', async () => {
    const season = await startBracketCup(keeper, '2032');
    const { id: seasonId } = season.cup.season;
    const pool = await makePool(ada, seasonId);
    const graceId = await putInPool(server.app, grace, pool);
    await season.predict(ada, pool, {
      orders: { A: ['Spain', null, null, null], B: [null, 'Hungary', null, null] },
      winners: { 25: 'Spain' },
    });
    await pickScore(server.app, graceId, season.opener.id, '2-1');
    await season.startAt(hoursAgo(9));
    const quarterFinal = await season.meet(25, ['Spain', 'Hungary']);
    await scoreSeason(server.app.db, seasonId);

    const before = await standingsFor(ada, pool);
    expect(linesOf(before.members)).toEqual(['1 Ada 12', '2 Grace 0']);
    expect(before.latestRound).toBeNull();

    await end(season.opener.id, '2-1');
    const first = await standingsFor(ada, pool);
    expect(linesOf(first.members)).toEqual(['1 Ada 12', '2 Grace 10']);
    expect(movesOf(first.members)).toEqual(['Ada null', 'Grace null']);
    expect(linesOf(first.latestRound?.members)).toEqual(['1 Grace 10', '2 Ada 0']);

    await end(quarterFinal, '1-0');
    await season.meet(29, ['Spain', null], inHours(20));
    await scoreSeason(server.app.db, seasonId);

    const { members, latestRound } = await standingsFor(ada, pool);
    const nothing = { points: 0, exactScore: 0, goalDifference: 0, outcome: 0 };
    expect(members).toMatchObject([
      { name: 'Ada', points: 20, matchScores: nothing, bracket: { points: 20 }, movement: 1 },
      {
        name: 'Grace',
        points: 10,
        matchScores: { ...nothing, points: 10, exactScore: 1 },
        bracket: { points: 0 },
        movement: -1,
      },
    ]);
    expect(latestRound).toMatchObject({ kind: 'quarter_finals' });
    expect(latestRound?.members).toMatchObject([
      { name: 'Ada', points: 12, matchScores: nothing, bracket: { points: 12 } },
      { name: 'Grace', points: 0, matchScores: nothing, bracket: { points: 0 } },
    ]);
  });

  it('leaves the bracket out from the moment the pool stops playing it, also before its points are counted again', async () => {
    const season = await startBracketCup(keeper, '2032');
    const pool = await makePool(ada, season.cup.season.id);
    await season.predict(ada, pool, { orders: { A: ['Spain', null, null, null] } });
    await season.startAt(hoursAgo(9));
    await season.meet(25, ['Spain', null]);
    await scoreSeason(server.app.db, season.cup.season.id);
    expect((await standingsFor(ada, pool)).members).toMatchObject([
      { points: 6, bracket: { points: 6 } },
    ]);

    const { matchScores } = readyMade.classic;
    const saved = await ada('PUT', `/api/v1/pools/${pool.id}/rules`, { matchScores });
    expect(saved.statusCode).toBe(200);

    expect((await standingsFor(ada, pool)).members).toMatchObject([{ points: 0, bracket: null }]);
  });

  it('goes back to the round before when the only result of a round goes', async () => {
    const pool = await makePool(ada, cup.season.id);
    const group = await addPlayedMatch(cup, cup.round('matchday', 3));
    const later = await addPlayedMatch(cup, cup.round('quarter_finals'), ['Spain', 'Germany']);
    await pickScore(server.app, pool.memberId, group, '2-1');
    await pickScore(server.app, pool.memberId, later, '3-1');
    await end(group, '2-1');
    await end(later, '1-0');

    const withBoth = await standingsFor(ada, pool);
    expect(withBoth.latestRound).toMatchObject({ kind: 'quarter_finals' });
    expect(movesOf(withBoth.members)).toEqual(['Ada 0']);

    await server.app.db.delete(results).where(eq(results.matchId, later));
    await scoreMatch(server.app.db, later);

    const { members, latestRound } = await standingsFor(ada, pool);
    expect(linesOf(members)).toEqual(['1 Ada 10']);
    expect(movesOf(members)).toEqual(['Ada null']);
    expect(latestRound).toMatchObject({ kind: 'matchday', position: 3 });
    expect(linesOf(latestRound?.members)).toEqual(['1 Ada 10']);
  });

  it('answers as of one moment, also when a result is counted in between', async () => {
    const pool = await makePool(ada, cup.season.id);
    const first = await addPlayedMatch(cup);
    const second = await addPlayedMatch(cup, cup.round('matchday', 2), ['Spain', 'Italy']);
    await pickScore(server.app, pool.memberId, first, '2-1');
    await pickScore(server.app, pool.memberId, second, '2-0');
    await end(first, '2-1');

    const [standings] = await whileOpen(server.app, {
      before: (tx) => tx.execute(sql`LOCK TABLE ledger_lines`),
      calls: [() => standingsFor(ada, pool)],
      after: async (tx) => {
        await tx.insert(results).values({ matchId: second, homeGoals: 2, awayGoals: 0 });
        await scoreMatch(tx, second);
      },
    });

    expect(linesOf(standings.members)).toEqual(['1 Ada 10']);
    expect(standings.latestRound).toMatchObject({ position: 1 });
    const later = await standingsFor(ada, pool);
    expect(linesOf(later.members)).toEqual(['1 Ada 20']);
    expect(later.latestRound).toMatchObject({ position: 2 });
  });

  it('keeps the points of a person apart in each of their pools', async () => {
    const office = await makePool(ada, cup.season.id, 'Office');
    const family = await makePool(ada, cup.season.id, 'Family', 'simple');
    const other = await addCup(keeper, '2032');
    const later = await makePool(ada, other.season.id, 'Later');
    const matchId = await addPlayedMatch(cup);
    await pickScore(server.app, office.memberId, matchId, '2-1');
    await pickScore(server.app, family.memberId, matchId, '1-0');

    await end(matchId, '2-1');

    expect(linesOf((await standingsFor(ada, office)).members)).toEqual(['1 Ada 10']);
    expect(linesOf((await standingsFor(ada, family)).members)).toEqual(['1 Ada 1']);
    expect(await standingsFor(ada, later)).toMatchObject({
      members: [{ points: 0 }],
      latestRound: null,
    });
  });
});
