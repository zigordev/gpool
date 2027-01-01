import { expectProblem } from '@zigordev/test/app';
import { eq, sql } from 'drizzle-orm';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { startBracketCup } from '../../../test/bracket.ts';
import {
  addCup,
  addMatch,
  type Cup,
  type CupTeam,
  clearMatchData,
  hoursAgo,
  inHours,
} from '../../../test/cup.ts';
import { whileOpen } from '../../../test/locks.ts';
import { addResult, pickScore, putInPool, putPick, saveResult } from '../../../test/picks.ts';
import { type List, makePool, read } from '../../../test/pools.ts';
import { type Call, keeperEmail, type Method, useSignedInApp } from '../../../test/signed-in.ts';
import { heard, untilQuiet, useStreams } from '../../../test/streams.ts';
import { matches, poolMembers, scorePicks } from '../../db/schema.ts';
import type { Match, MatchDetail } from '../matches/schemas.ts';
import type { Pool } from '../pools/schemas.ts';
import { scoreMatch, scoreSeason } from '../scoring/service.ts';
import type { PoolMatch, PoolRound, PoolRoundDetail } from './schemas.ts';

const { server, logs, nobody, callWith, headersOf, signIn } = useSignedInApp();
const openStream = useStreams(server);
const missing = '0190d4c2-0000-7000-8000-000000000000';
const anHour = 3_600_000;
let keeper: Call;
let ada: Call;
let grace: Call;
let cup: Cup;
let final: Match;
let pool: Pool;

beforeAll(async () => {
  keeper = await signIn(keeperEmail);
  ada = await signIn('ada@example.com', 'Ada');
  grace = await signIn('grace@example.com', 'Grace');
});

beforeEach(async () => {
  cup = await addCup(keeper);
  final = await addMatch(cup, inHours(700), cup.round('final'), ['Spain', 'Germany']);
  pool = await makePool(ada, cup.season.id);
});

afterEach(async () => {
  vi.useRealTimers();
  await clearMatchData(server.app);
});

async function roundsFor(person: Call, { id }: Pool = pool): Promise<PoolRound[]> {
  return (await read<List<PoolRound>>(person, `/api/v1/pools/${id}/rounds`)).items;
}

function roundFor(person: Call, roundId: string, { id }: Pool = pool): Promise<PoolRoundDetail> {
  return read<PoolRoundDetail>(person, `/api/v1/pools/${id}/rounds/${roundId}`);
}

function roundOf(memberId: string, person: Call, roundId: string): Promise<PoolRoundDetail> {
  const url = `/api/v1/pools/${pool.id}/rounds/${roundId}?memberId=${memberId}`;
  return read<PoolRoundDetail>(person, url);
}

function matchFor(person: Call, { id }: Pick<Match, 'id'>, where: Pool = pool): Promise<PoolMatch> {
  return read<PoolMatch>(person, `/api/v1/pools/${where.id}/matches/${id}`);
}

async function nearestFor(person: Call, where: Pool = pool): Promise<string[]> {
  const rounds = await roundsFor(person, where);
  return rounds.filter(({ nearest }) => nearest).map(({ kind, position }) => `${kind} ${position}`);
}

async function currentFor(person: Call, where: Pool = pool): Promise<string[]> {
  const rounds = await roundsFor(person, where);
  return rounds
    .filter(({ current }) => current)
    .map(
      ({ kind, position, openMatches, missingPicks }) =>
        `${kind} ${position}: ${missingPicks} of ${openMatches}`
    );
}

async function missingFor(person: Call, { id }: Pool = pool): Promise<number> {
  const one = await read<Pool>(person, `/api/v1/pools/${id}`);
  const { items } = await read<List<Pool>>(person, '/api/v1/pools');
  expect(items.find((item) => item.id === id)?.missingPicks).toBe(one.missingPicks);
  return one.missingPicks;
}

async function pickFor(person: Call, match: Match, where: Pool = pool): Promise<string | null> {
  const { matches } = await roundFor(person, match.roundId, where);
  const pick = matches.find(({ id }) => id === match.id)?.pick;
  return pick ? `${pick.home}-${pick.away}` : null;
}

async function pick(person: Call, match: Match, text: string, where: Pool = pool): Promise<void> {
  expect((await putPick(person, where, match, text)).statusCode).toBe(200);
}

async function move(match: Match, kickOff: string): Promise<void> {
  const response = await keeper('PATCH', `/api/v1/matches/${match.id}`, { kickOff });
  expect(response.statusCode).toBe(200);
}

async function count(match: Match): Promise<void> {
  await scoreMatch(server.app.db, match.id);
}

async function end(match: Match, text: string): Promise<void> {
  await move(match, hoursAgo(3));
  await addResult(server.app, match.id, text);
  await count(match);
}

function setTeams({ id }: Match, [home, away]: readonly [CupTeam, CupTeam]) {
  return keeper('PATCH', `/api/v1/matches/${id}`, {
    homeTeamId: cup.team(home).id,
    awayTeamId: cup.team(away).id,
  });
}

async function memberOf(person: Call): Promise<string> {
  return (await read<Pool>(person, `/api/v1/pools/${pool.id}`)).memberId;
}

async function picksOf({ id }: Match): Promise<string[]> {
  const picks = await server.app.db
    .select({ home: scorePicks.homeGoals, away: scorePicks.awayGoals })
    .from(scorePicks)
    .where(eq(scorePicks.matchId, id));
  return picks.map(({ home, away }) => `${home}-${away}`).sort();
}

function pointersOf(problem: { readonly params: Readonly<Record<string, unknown>> }): string[] {
  return (problem.params.errors as { pointer: string }[]).map((error) => error.pointer);
}

describe('who reaches the rounds and the picks of a pool', () => {
  it.each<[Method, string, (match: Match) => string]>([
    ['GET', 'rounds', () => 'rounds'],
    ['GET', 'one round', ({ roundId }) => `rounds/${roundId}`],
    ['GET', 'the round of one', ({ roundId }) => `rounds/${roundId}?memberId=${pool.memberId}`],
    ['GET', 'one match', ({ id }) => `matches/${id}`],
    ['PUT', 'a pick', ({ id }) => `score-picks/${id}`],
  ])('is its members only: %s %s', async (method, _, pathTo) => {
    const match = await addMatch(cup, inHours(1));
    await makePool(grace, cup.season.id, 'Family');
    const url = `/api/v1/pools/${pool.id}/${pathTo(match)}`;
    const body =
      method === 'PUT'
        ? { homeTeamId: match.homeTeam?.id, awayTeamId: match.awayTeam?.id, home: 1, away: 0 }
        : undefined;
    const locked = { ...body, away: 1 };

    expectProblem(await nobody(method, url, body), { status: 401, code: 'auth.unauthenticated' });
    expectProblem(await grace(method, url, body), { status: 404, code: 'pool.not_found' });
    expect((await ada(method, url, body)).statusCode).toBe(200);

    await move(match, hoursAgo(1));

    expectProblem(await grace(method, url, body && locked), {
      status: 404,
      code: 'pool.not_found',
    });
  });
});

describe('GET /api/v1/pools/{poolId}/rounds', () => {
  it('lists every round of the season in its order, and how many picks are missing in each', async () => {
    const [first, second] = [cup.round('matchday', 1), cup.round('matchday', 2)];
    await addMatch(cup, hoursAgo(1), first);
    const next = await addMatch(cup, inHours(2), first, ['Italy', 'Albania']);
    await addMatch(cup, inHours(3), first, ['Germany', 'Scotland']);
    await addMatch(cup, inHours(50), second, ['Spain', 'Italy']);
    await cup.save(cup.planned(cup.round('semi_finals'), ['Spain', null], inHours(600)));
    await pick(ada, next, '1-0');

    const rounds = await roundsFor(ada);

    expect(
      rounds.map(({ stage, kind, position, current, knownMatches, openMatches, missingPicks }) =>
        [stage, kind, position, current, knownMatches, openMatches, missingPicks].join(' ')
      )
    ).toEqual([
      'table matchday 1 true 3 2 1',
      'table matchday 2 false 1 1 1',
      'table matchday 3 false 0 0 0',
      'knockout quarter_finals 1 false 0 0 0',
      'knockout semi_finals 2 false 1 0 0',
      'knockout third_place 3 false 0 0 0',
      'knockout final 4 false 1 1 1',
    ]);
    expect(rounds[0]?.id).toBe(first);
  });

  it('calls the round of the match whose kick-off is closest to now the nearest one', async () => {
    const [first, second] = [cup.round('matchday', 1), cup.round('matchday', 2)];
    const played = await addMatch(cup, hoursAgo(10), first);
    await addMatch(cup, hoursAgo(80), first, ['Italy', 'Albania']);
    await addMatch(cup, inHours(12), second, ['Spain', 'Italy']);

    expect(await nearestFor(ada)).toEqual(['matchday 1']);
    expect(await currentFor(ada)).toEqual(['matchday 2: 1 of 1']);

    await move(played, hoursAgo(14));
    expect(await nearestFor(ada)).toEqual(['matchday 2']);
    expect((await roundFor(ada, second)).nearest).toBe(true);
    expect((await roundFor(ada, first)).nearest).toBe(false);
  });

  it('counts a match whose teams nobody knows yet as the nearest one too', async () => {
    await addMatch(cup, hoursAgo(90));
    await cup.save(cup.planned(cup.round('quarter_finals'), [null, null], inHours(20)));

    expect(await nearestFor(ada)).toEqual(['quarter_finals 1']);
  });

  it('has no nearest round before the first match is there', async () => {
    const other = await addCup(keeper, '2032');
    const later = await makePool(ada, other.season.id, 'Later');

    expect(await nearestFor(ada, later)).toEqual([]);
  });

  it('calls the round of the match that locks next the current one, also when an earlier round has one left', async () => {
    const [first, second] = [cup.round('matchday', 1), cup.round('matchday', 2)];
    const postponed = await addMatch(cup, inHours(90), first);
    const next = await addMatch(cup, inHours(4), second, ['Italy', 'Albania']);

    expect(await currentFor(ada)).toEqual(['matchday 2: 1 of 1']);

    await move(next, hoursAgo(1));
    expect(await currentFor(ada)).toEqual(['matchday 1: 1 of 1']);

    await move(postponed, hoursAgo(1));
    expect(await currentFor(ada)).toEqual(['final 4: 1 of 1']);
  });

  it('has no current round while no match takes a pick', async () => {
    const other = await addCup(keeper, '2032');
    await other.save(
      other.planned(other.round('matchday'), ['Spain', 'Italy'], hoursAgo(1)),
      other.planned(other.round('final'), [null, 'Italy'], inHours(500))
    );
    const later = await makePool(ada, other.season.id, 'Later');

    expect(await currentFor(ada, later)).toEqual([]);
    expect(await missingFor(ada, later)).toBe(0);
  });

  it('counts the picks of each person in each pool apart, as the pools do', async () => {
    const roundId = cup.round('matchday');
    const [one, two] = [
      await addMatch(cup, inHours(2), roundId),
      await addMatch(cup, inHours(3), roundId, ['Italy', 'Albania']),
    ];
    const family = await makePool(ada, cup.season.id, 'Family');
    await putInPool(server.app, grace, pool);
    await pick(ada, one, '1-0');
    await pick(ada, two, '1-0');
    await pick(grace, two, '0-0');

    expect(await currentFor(ada)).toEqual(['matchday 1: 0 of 2']);
    expect(await currentFor(ada, family)).toEqual(['matchday 1: 2 of 2']);
    expect(await currentFor(grace)).toEqual(['matchday 1: 1 of 2']);
    expect([await missingFor(ada), await missingFor(ada, family), await missingFor(grace)]).toEqual(
      [0, 2, 1]
    );
  });
});

describe('GET /api/v1/pools/{poolId}/rounds/{roundId}', () => {
  it('gives its matches by kick-off, whether each takes a pick, and what you picked', async () => {
    const roundId = cup.round('semi_finals');
    const later = await addMatch(cup, inHours(5), roundId, ['Italy', 'Germany']);
    const [half] = await cup.save({
      ...cup.planned(roundId, ['Spain', null], inHours(1)),
      number: 29,
      homeOrigin: 'W25',
      awayOrigin: 'W27',
    });
    await pick(ada, later, '1-3');

    const round = await roundFor(ada, roundId);

    expect(round).toMatchObject({
      id: roundId,
      kind: 'semi_finals',
      position: 2,
      stage: 'knockout',
      current: true,
      openMatches: 1,
      missingPicks: 0,
    });
    expect(round.matches).toEqual([
      {
        id: half?.id,
        number: 29,
        kickOff: half?.kickOff,
        locksAt: half?.kickOff,
        homeTeam: cup.team('Spain'),
        awayTeam: null,
        homeOrigin: 'W25',
        awayOrigin: 'W27',
        result: null,
        open: false,
        pick: null,
        earned: null,
      },
      {
        id: later.id,
        number: null,
        kickOff: later.kickOff,
        locksAt: later.kickOff,
        homeTeam: cup.team('Italy'),
        awayTeam: cup.team('Germany'),
        homeOrigin: null,
        awayOrigin: null,
        result: null,
        open: true,
        pick: { home: 1, away: 3, updatedAt: expect.any(String) },
        earned: null,
      },
    ]);

    await move(later, hoursAgo(1));

    const [started] = (await roundFor(ada, roundId)).matches;
    expect(started).toMatchObject({ id: later.id, open: false, pick: { home: 1, away: 3 } });
  });

  it('gives each result, and what your pick earned in this pool, by its own rules', async () => {
    const roundId = cup.round('semi_finals');
    const family = await makePool(ada, cup.season.id, 'Family', 'four_three_two');
    await putInPool(server.app, grace, pool);
    const [exact, close] = [
      await addMatch(cup, inHours(1), roundId, ['Italy', 'Germany']),
      await addMatch(cup, inHours(2), roundId, ['Spain', 'Hungary']),
    ];
    await pick(ada, exact, '2-2');
    await pick(ada, close, '1-0');
    await pick(ada, close, '2-0', family);
    await pick(grace, exact, '1-1');
    await move(exact, hoursAgo(4));
    await move(close, hoursAgo(3));
    await saveResult(keeper, exact.id, '1-1', { extraTime: '2-2', shootOut: '4-5' });
    await saveResult(keeper, close.id, '3-1');
    await count(exact);
    await count(close);

    const earnedBy = async (person: Call, where?: Pool) =>
      (await roundFor(person, roundId, where)).matches.map(({ earned }) => earned);

    expect(await earnedBy(ada)).toEqual([
      { rule: 'exact_score', points: 10 },
      { rule: 'outcome', points: 5 },
    ]);
    expect(await earnedBy(ada, family)).toEqual([null, { rule: 'goal_difference', points: 3 }]);
    expect(await earnedBy(grace)).toEqual([{ rule: 'outcome', points: 5 }, null]);
    expect((await roundFor(grace, roundId)).matches.map(({ result }) => result)).toEqual([
      {
        afterNinetyMinutes: { home: 1, away: 1 },
        afterExtraTime: { home: 2, away: 2 },
        shootOut: { home: 4, away: 5 },
        bestPlayerId: null,
      },
      {
        afterNinetyMinutes: { home: 3, away: 1 },
        afterExtraTime: null,
        shootOut: null,
        bestPlayerId: null,
      },
    ]);
  });

  it('gives what a bracket earned in it, team by team, yours or that of somebody else', async () => {
    const season = await startBracketCup(keeper, '2032');
    const { id: seasonId } = season.cup.season;
    const where = await makePool(ada, seasonId, 'Family');
    const graceId = await putInPool(server.app, grace, where);
    const orders = {
      A: ['Spain', null, null, null],
      B: ['Germany', 'Hungary', null, null],
    } as const;
    await season.predict(ada, where, { orders, winners: { 27: 'Germany' } });
    await season.predict(grace, where, { orders: { A: [null, 'Spain', null, null] } });
    await season.startAt(hoursAgo(9));
    const first = await season.meet(25, ['Spain', 'Hungary'], hoursAgo(5));
    const second = await season.meet(28, ['Germany', 'Wales'], hoursAgo(3));
    const semiFinal = await season.meet(30, ['Germany', null], inHours(3));
    await pickScore(server.app, where.memberId, first, '2-1');
    await saveResult(keeper, first, '2-1');
    await scoreMatch(server.app.db, first);
    await scoreSeason(server.app.db, seasonId);
    const line = (matchId: string, name: Parameters<typeof season.cup.team>[0], exact = true) => ({
      matchId,
      team: season.cup.team(name),
      rule: exact ? 'exact_match' : 'right_round',
      points: exact ? 6 : 3,
    });

    const quarterFinals = season.cup.round('quarter_finals');
    const own = await roundFor(ada, quarterFinals, where);
    const ofGrace = await read<PoolRoundDetail>(
      ada,
      `/api/v1/pools/${where.id}/rounds/${quarterFinals}?memberId=${graceId}`
    );

    const teamsOfFirst = [line(first, 'Spain'), line(first, 'Hungary')];
    expect(own.bracket).toEqual([
      ...teamsOfFirst.toSorted((one, other) => (one.team.id < other.team.id ? -1 : 1)),
      line(second, 'Germany', false),
    ]);
    expect(own.matches).toHaveLength(4);
    expect(own.matches[0]).toMatchObject({
      id: first,
      earned: { rule: 'exact_score', points: 10 },
    });
    expect(ofGrace.bracket).toEqual([line(first, 'Spain', false)]);
    expect((await roundFor(ada, season.cup.round('semi_finals'), where)).bracket).toEqual([
      { ...line(semiFinal, 'Germany'), points: 8 },
    ]);
    expect((await roundFor(ada, season.cup.round('matchday'), where)).bracket).toEqual([]);
    const detail = await read<PoolMatch>(ada, `/api/v1/pools/${where.id}/matches/${first}`);
    expect(detail.earned).toEqual({ rule: 'exact_score', points: 10 });
    expect(detail.picks?.map(({ name, earned }) => [name, earned?.points])).toEqual([
      ['Ada', 10],
      ['Grace', undefined],
    ]);
  });

  it('says when it was read, by the clock of the database', async () => {
    const isoNow = `to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`;
    const clock = async () => {
      const { rows } = await server.app.db.execute<{ now: string }>(
        sql.raw(`SELECT ${isoNow} AS now`)
      );
      return rows[0]?.now ?? '';
    };

    const before = await clock();
    const { asOf } = await roundFor(ada, final.roundId);
    const after = await clock();

    expect([asOf, before, after].sort()).toEqual([before, asOf, after]);
  });

  it('gives what somebody else picked and earned once a match has locked, whoever asks', async () => {
    const roundId = cup.round('semi_finals');
    const graceId = await putInPool(server.app, grace, pool);
    const mary = await signIn('mary@example.com', 'Mary');
    await putInPool(server.app, mary, pool);
    const [played, started] = [
      await addMatch(cup, inHours(1), roundId, ['Italy', 'Germany']),
      await addMatch(cup, inHours(2), roundId, ['Spain', 'Hungary']),
    ];
    await pick(grace, played, '2-1');
    await pick(grace, started, '0-3');
    await pick(mary, played, '1-1');
    await end(played, '1-0');
    await move(started, hoursAgo(1));

    for (const person of [ada, mary]) {
      expect((await roundOf(graceId, person, roundId)).matches).toMatchObject([
        {
          id: played.id,
          result: { afterNinetyMinutes: { home: 1, away: 0 } },
          pick: { home: 2, away: 1, updatedAt: null },
          earned: { rule: 'outcome', points: 5 },
        },
        { id: started.id, result: null, pick: { home: 0, away: 3, updatedAt: null }, earned: null },
      ]);
    }
    expect((await roundOf(pool.memberId, mary, roundId)).matches).toMatchObject([
      { id: played.id, pick: null, earned: null },
      { id: started.id, pick: null, earned: null },
    ]);
  });

  it('gives nothing of somebody else for a match that has not locked, also after an old result', async () => {
    const graceId = await putInPool(server.app, grace, pool);
    const [open, moved] = [
      await addMatch(cup, inHours(1)),
      await addMatch(cup, inHours(2), cup.round('matchday'), ['Italy', 'Albania']),
    ];
    await pick(grace, open, '2-1');
    await pick(grace, moved, '2-0');
    await end(moved, '2-0');
    await keeper('DELETE', `/api/v1/matches/${moved.id}/result`);
    await move(moved, inHours(24));

    const { matches: own, ...ofGrace } = await roundFor(grace, open.roundId);
    const { matches: shown, ...ofAda } = await roundOf(graceId, ada, open.roundId);

    expect(own).toMatchObject([
      { id: open.id, open: true, pick: { home: 2, away: 1 }, earned: null },
      { id: moved.id, open: true, pick: { home: 2, away: 0 }, earned: { points: 10 } },
    ]);
    expect(shown).toEqual(own.map((match) => ({ ...match, pick: null, earned: null })));
    expect([ofGrace.missingPicks, ofAda.missingPicks]).toEqual([0, 2]);
  });

  it('hides the picks of the others by the clock of the database', async () => {
    const graceId = await putInPool(server.app, grace, pool);
    const [started, soon] = [
      await addMatch(cup, hoursAgo(1)),
      await addMatch(cup, inHours(1), cup.round('matchday'), ['Italy', 'Albania']),
    ];
    for (const { id } of [started, soon]) {
      await pickScore(server.app, graceId, id, '1-0');
    }

    for (const wrongBy of [-4 * anHour, 4 * anHour]) {
      vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + wrongBy });
      const { matches: shown } = await roundOf(graceId, ada, started.roundId);
      vi.useRealTimers();

      expect(shown.map(({ pick }) => pick?.home)).toEqual([1, undefined]);
    }
  });

  it('answers your own id as it answers without one', async () => {
    const match = await addMatch(cup, inHours(1));
    await pick(ada, match, '2-1');

    const { asOf, ...round } = await roundFor(ada, match.roundId);

    expect(round.matches[0]?.pick).toMatchObject({
      home: 2,
      away: 1,
      updatedAt: expect.any(String),
    });
    for (const memberId of [pool.memberId, pool.memberId.toUpperCase()]) {
      expect(await roundOf(memberId, ada, match.roundId)).toEqual({
        ...round,
        asOf: expect.any(String),
      });
    }
  });

  it('answers 404 to an id that nobody in this pool has, and 400 to none at all', async () => {
    const family = await makePool(ada, cup.season.id, 'Family');
    const url = `/api/v1/pools/${pool.id}/rounds/${final.roundId}`;

    for (const memberId of [missing, family.memberId]) {
      expectProblem(await ada('GET', `${url}?memberId=${memberId}`), {
        status: 404,
        code: 'pool_member.not_found',
      });
    }
    for (const query of ['memberId=ada', 'memberId=', 'member=1']) {
      expectProblem(await ada('GET', `${url}?${query}`), { status: 400, code: 'request.invalid' });
    }
  });

  it('answers 404 to no round, and to one that the pool does not follow', async () => {
    const other = await addCup(keeper, '2032');

    for (const roundId of [missing, other.round('matchday')]) {
      expectProblem(await ada('GET', `/api/v1/pools/${pool.id}/rounds/${roundId}`), {
        status: 404,
        code: 'round.not_found',
      });
    }
  });
});

describe('GET /api/v1/pools/{poolId}/matches/{matchId}', () => {
  const whoPicked = ({ picks }: PoolMatch) =>
    picks?.map(({ name, pick: picked, earned }) =>
      [name, picked ? `${picked.home}-${picked.away}` : 'nothing', earned?.points ?? 0].join(' ')
    );

  it('gives the match with its round, and only your own pick until it locks', async () => {
    const match = await addMatch(cup, inHours(1), cup.round('semi_finals'), ['Italy', 'Germany']);
    await putInPool(server.app, grace, pool);
    await pick(ada, match, '1-3');
    await pick(grace, match, '2-0');

    expect(await matchFor(ada, match)).toEqual({
      id: match.id,
      number: null,
      kickOff: match.kickOff,
      locksAt: match.kickOff,
      homeTeam: cup.team('Italy'),
      awayTeam: cup.team('Germany'),
      homeOrigin: null,
      awayOrigin: null,
      result: null,
      open: true,
      pick: { home: 1, away: 3, updatedAt: expect.any(String) },
      earned: null,
      asOf: expect.any(String),
      round: { id: match.roundId, kind: 'semi_finals', position: 2, stage: 'knockout' },
      picks: null,
    });
    expect(await matchFor(grace, match)).toMatchObject({ pick: { home: 2, away: 0 }, picks: null });
  });

  it('gives what everyone in the pool picked once it has locked, whoever asks', async () => {
    const match = await addMatch(cup, inHours(1));
    const family = await makePool(grace, cup.season.id, 'Family');
    const graceId = await putInPool(server.app, grace, pool);
    const mary = await signIn('mary@example.com', 'Mary');
    const maryId = await putInPool(server.app, mary, pool);
    await pick(mary, match, '2-0');
    await pick(grace, match, '0-0', family);

    await move(match, hoursAgo(1));

    const nothing = { pick: null, earned: null };
    expect((await matchFor(ada, match)).picks).toEqual([
      { id: maryId, name: 'Mary', you: false, pick: { home: 2, away: 0 }, earned: null },
      { id: pool.memberId, name: 'Ada', you: true, ...nothing },
      { id: graceId, name: 'Grace', you: false, ...nothing },
    ]);
    expect((await matchFor(mary, match)).picks?.map(({ you }) => you)).toEqual([
      true,
      false,
      false,
    ]);
    expect(whoPicked(await matchFor(grace, match, family))).toEqual(['Grace 0-0 0']);
  });

  it('puts the most points first, and whoever made no pick last, by this match alone', async () => {
    const match = await addMatch(cup, inHours(1));
    const other = await addMatch(cup, inHours(1), match.roundId, ['Italy', 'Albania']);
    const family = await makePool(ada, cup.season.id, 'Family', 'four_three_two');
    const picks = { Grace: '0-2', Mary: '1-0', Joan: '3-1', Edith: '2-0' };
    for (const [name, text] of Object.entries(picks)) {
      const person = await signIn(`${name.toLowerCase()}@example.com`, name);
      await putInPool(server.app, person, family);
      await pick(person, match, text, family);
      await pick(person, other, text, family);
    }

    await end(other, '0-2');
    await end(match, '2-0');

    expect(whoPicked(await matchFor(ada, match, family))).toEqual([
      'Edith 2-0 4',
      'Joan 3-1 3',
      'Mary 1-0 2',
      'Grace 0-2 0',
      'Ada nothing 0',
    ]);
  });

  it('shows the picks by the clock of the database, also when that of the API is wrong', async () => {
    const [soon, started] = [
      await addMatch(cup, inHours(1)),
      await addMatch(cup, hoursAgo(1), cup.round('matchday'), ['Italy', 'Albania']),
    ];

    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 2 * anHour });
    expect((await matchFor(ada, soon)).picks).toBeNull();
    vi.setSystemTime(Date.now() - 4 * anHour);
    expect((await matchFor(ada, started)).picks).toHaveLength(1);
  });

  it('answers 404 to no match, and to one that the pool does not follow', async () => {
    const other = await addCup(keeper, '2032');
    const elsewhere = await addMatch(other, hoursAgo(1));

    for (const matchId of [missing, elsewhere.id]) {
      expectProblem(await ada('GET', `/api/v1/pools/${pool.id}/matches/${matchId}`), {
        status: 404,
        code: 'match.not_found',
      });
    }
  });
});

describe('PUT /api/v1/pools/{poolId}/score-picks/{matchId}', () => {
  it('saves the pick, and a second one takes its place, in this pool only', async () => {
    const match = await addMatch(cup, inHours(1));
    const family = await makePool(ada, cup.season.id, 'Family');

    const first = await putPick(ada, pool, match, '2-1');
    const second = await putPick(ada, pool, match, '0-99');

    expect(first.statusCode).toBe(200);
    expect(first.json()).toEqual({
      matchId: match.id,
      home: 2,
      away: 1,
      updatedAt: expect.any(String),
    });
    const { matches: shown } = await roundFor(ada, match.roundId);
    const { matchId, ...saved } = second.json();
    expect(matchId).toBe(match.id);
    expect(shown.map((one) => one.pick)).toEqual([saved]);
    expect(saved).toMatchObject({ home: 0, away: 99 });
    expect(Date.parse(saved.updatedAt)).toBeGreaterThan(Date.parse(first.json().updatedAt));
    expect(await pickFor(ada, match, family)).toBe(null);
  });

  it('answers 400 naming every field that is wrong', async () => {
    const match = await addMatch(cup, inHours(1));
    const url = `/api/v1/pools/${pool.id}/score-picks/${match.id}`;
    const teams = { homeTeamId: match.homeTeam?.id, awayTeamId: match.awayTeam?.id };
    const wrong = [
      [{ ...teams, home: -1, away: 100 }, ['/home', '/away']],
      [{ ...teams, home: 1.5, away: '1' }, ['/home', '/away']],
      [{ ...teams, home: 1 }, ['/away']],
      [{ home: 1, away: 1 }, ['/homeTeamId', '/awayTeamId']],
      [{ ...teams, home: 1, away: 1, points: 10 }, ['/points']],
    ] as const;

    for (const [body, pointers] of wrong) {
      const problem = expectProblem(await ada('PUT', url, body), {
        status: 400,
        code: 'request.invalid',
      });
      expect(pointersOf(problem)).toEqual(pointers);
    }
    expect(await pickFor(ada, match)).toBe(null);
  });

  it('answers 404 to no match, and to one that the pool does not follow', async () => {
    const other = await addCup(keeper, '2032');
    const elsewhere = await addMatch(other, inHours(1));

    for (const match of [{ ...elsewhere, id: missing }, elsewhere]) {
      expectProblem(await putPick(ada, pool, match, '1-0'), {
        status: 404,
        code: 'match.not_found',
      });
    }
  });

  it('answers 409 from the kick-off on, and takes picks again when the kick-off moves back', async () => {
    const match = await addMatch(cup, inHours(1));
    await pick(ada, match, '1-0');

    await move(match, hoursAgo(0));
    expectProblem(await putPick(ada, pool, match, '3-0'), { status: 409, code: 'pick.locked' });
    expect(await pickFor(ada, match)).toBe('1-0');

    await move(match, inHours(24));
    await pick(ada, match, '3-0');
    expect(await pickFor(ada, match)).toBe('3-0');
  });

  it('answers 409 to a pick for other teams than the match has', async () => {
    const italy = { homeTeam: cup.team('Italy'), awayTeam: cup.team('Germany') };
    const around = { homeTeam: cup.team('Germany'), awayTeam: cup.team('Spain') };

    for (const teams of [italy, around]) {
      expectProblem(await putPick(ada, pool, { ...final, ...teams }, '1-0'), {
        status: 409,
        code: 'match.teams_changed',
      });
    }
    await keeper('PATCH', `/api/v1/matches/${final.id}`, { awayTeamId: null });
    expectProblem(await putPick(ada, pool, final, '1-0'), {
      status: 409,
      code: 'match.teams_changed',
    });
  });

  it('counts by the clock of the database, also when that of the API is wrong', async () => {
    const started = await addMatch(cup, hoursAgo(1));
    const ahead = await addMatch(cup, inHours(1), started.roundId, ['Germany', 'Scotland']);

    for (const wrongBy of [-2 * anHour, 2 * anHour]) {
      vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + wrongBy });
      const late = await putPick(ada, pool, started, '1-0');
      const inTime = await putPick(ada, pool, ahead, '1-0');
      vi.useRealTimers();

      expectProblem(late, { status: 409, code: 'pick.locked' });
      expect(inTime.statusCode).toBe(200);
    }
  });

  it('locks to the moment, and everyone in the pool sees the pick from then on', async () => {
    const match = await addMatch(cup, new Date(Date.now() + 1_500).toISOString());
    await pick(ada, match, '1-0');
    expect((await matchFor(ada, match)).picks).toBeNull();

    await server.app.db.execute(
      sql`SELECT pg_sleep(extract(epoch FROM kick_off - now())) FROM matches WHERE id = ${match.id}`
    );

    expectProblem(await putPick(ada, pool, match, '2-0'), { status: 409, code: 'pick.locked' });
    expect((await matchFor(ada, match)).picks).toHaveLength(1);
  });
});

describe('a pick that arrives while something else changes', () => {
  it.each([
    ['its match starts', () => ({ kickOff: new Date(0) }), 'pick.locked'],
    [
      'its match gets another team',
      () => ({ awayTeamId: cup.team('Italy').id }),
      'match.teams_changed',
    ],
  ])('is not saved when %s', async (_, change, code) => {
    const match = await addMatch(cup, inHours(1));

    const [response] = await whileOpen(server.app, {
      before: (tx) => tx.update(matches).set(change()).where(eq(matches.id, match.id)),
      calls: [() => putPick(ada, pool, match, '1-0')],
    });

    expectProblem(response, { status: 409, code });
    expect(await picksOf(match)).toEqual([]);
  });

  it('is not saved when its match goes', async () => {
    const match = await addMatch(cup, inHours(1));

    const [response] = await whileOpen(server.app, {
      before: (tx) => tx.delete(matches).where(eq(matches.id, match.id)),
      calls: [() => putPick(ada, pool, match, '1-0')],
    });

    expectProblem(response, { status: 404, code: 'match.not_found' });
  });

  it('is not saved when the person is taken out of the pool', async () => {
    const match = await addMatch(cup, inHours(1));
    const memberId = await putInPool(server.app, grace, pool);

    const [response] = await whileOpen(server.app, {
      before: (tx) => tx.delete(poolMembers).where(eq(poolMembers.id, memberId)),
      calls: [() => putPick(grace, pool, match, '1-0')],
    });

    expectProblem(response, { status: 404, code: 'pool.not_found' });
    expect(await picksOf(match)).toEqual([]);
  });

  it('is saved first when it holds the match, and the change of the teams finds it', async () => {
    const match = await addMatch(cup, inHours(1));
    const { memberId } = pool;

    const [saved, changed] = await whileOpen(server.app, {
      before: (tx) =>
        tx.insert(scorePicks).values({ memberId, matchId: match.id, homeGoals: 0, awayGoals: 0 }),
      calls: [() => putPick(ada, pool, match, '1-0'), () => setTeams(match, ['Spain', 'Italy'])],
    });

    expect([saved.statusCode, changed.statusCode]).toEqual([200, 200]);
    expect(await picksOf(match)).toEqual([]);
  });
});

describe('the picks of a match that the keeper changes', () => {
  let match: Match;

  beforeEach(async () => {
    match = await addMatch(cup, inHours(1));
    await putInPool(server.app, grace, pool);
    await pick(ada, match, '2-1');
    await pick(grace, match, '0-3');
  });

  it('stay when only its kick-off moves', async () => {
    await move(match, inHours(2));

    expect(await picksOf(match)).toEqual(['0-3', '2-1']);
  });

  it('turn around with its two teams, and only those of that match', async () => {
    const other = await addMatch(cup, inHours(1), match.roundId, ['Germany', 'Scotland']);
    await pick(ada, other, '4-0');

    const response = await setTeams(match, ['Croatia', 'Spain']);

    expect(response.json()).toMatchObject({ pickCount: 2 } satisfies Partial<MatchDetail>);
    expect(await picksOf(match)).toEqual(['1-2', '3-0']);
    expect(await picksOf(other)).toEqual(['4-0']);
    expect(await pickFor(ada, match)).toBe('1-2');
  });

  it('go when it gets another team, and only those of that match', async () => {
    const other = await addMatch(cup, inHours(1), match.roundId, ['Germany', 'Scotland']);
    await pick(ada, other, '1-1');
    const url = `/api/v1/matches/${match.id}`;
    const before = (await keeper('GET', url)).json() as MatchDetail;

    const response = await setTeams(match, ['Spain', 'Italy']);

    expect(before.pickCount).toBe(2);
    expect(response.json()).toMatchObject({ pickCount: 0 } satisfies Partial<MatchDetail>);
    expect(await picksOf(match)).toEqual([]);
    expect(await picksOf(other)).toEqual(['1-1']);
    expect(await missingFor(ada)).toBe(1);
  });

  it('follow a whole list of matches in the same way', async () => {
    const other = await addMatch(cup, inHours(1), match.roundId, ['Germany', 'Scotland']);
    await pick(ada, other, '4-0');

    await cup.save(
      {
        ...cup.planned(match.roundId, ['Croatia', 'Spain'], match.kickOff),
        matchId: match.id,
      },
      {
        ...cup.planned(match.roundId, ['Germany', 'Hungary'], other.kickOff),
        matchId: other.id,
      }
    );

    expect(await picksOf(match)).toEqual(['1-2', '3-0']);
    expect(await picksOf(other)).toEqual([]);
  });

  it('go with it, and with the person who leaves the pool', async () => {
    await grace('DELETE', `/api/v1/pools/${pool.id}/members/${await memberOf(grace)}`);
    expect(await picksOf(match)).toEqual(['2-1']);

    expect((await keeper('DELETE', `/api/v1/matches/${match.id}`)).statusCode).toBe(204);
    expect(await server.app.db.$count(scorePicks)).toBe(0);
  });
});

describe('what the others picked', () => {
  const eitherGoals = /[:,[](73|37)[\],}]/;

  it('is in no answer of the pool until the match starts, and then only in two, for an admin too', async () => {
    const match = await addMatch(cup, inHours(1));
    const graceId = await putInPool(server.app, grace, pool);
    const mary = await signIn('mary@example.com', 'Mary');
    await putInPool(server.app, mary, pool);
    await pick(grace, match, '73-37');
    const paths = [
      '',
      '/rounds',
      `/rounds/${match.roundId}`,
      '/standings',
      '/members',
      '/changes',
      '/rules',
    ];
    const ofMatch = `/matches/${match.id}`;
    const ofGrace = `/rounds/${match.roundId}?memberId=${graceId}`;

    async function shownTo(person: Call): Promise<string[]> {
      const shown = [];
      for (const path of [...paths, ofMatch, ofGrace]) {
        const answer = await read(person, `/api/v1/pools/${pool.id}${path}`);
        if (eitherGoals.test(JSON.stringify(answer))) {
          shown.push(path);
        }
      }
      return shown;
    }

    expect(await shownTo(grace)).toEqual([`/rounds/${match.roundId}`, ofMatch, ofGrace]);
    expect(await shownTo(ada)).toEqual([]);
    expect(await shownTo(mary)).toEqual([]);

    await move(match, hoursAgo(1));

    expect(await shownTo(ada)).toEqual([ofMatch, ofGrace]);
    expect(await shownTo(mary)).toEqual([ofMatch, ofGrace]);
  });
});

describe('the live updates', () => {
  it('tell the other pages of the person about a pick, and nobody else', async () => {
    const match = await addMatch(cup, inHours(1));
    const headers = await headersOf('mary@example.com', 'Mary');
    const mary = callWith(headers);
    await putInPool(server.app, mary, pool);
    const page = await openStream(headers);
    const admins = await openStream(await headersOf('ada@example.com'));

    await pick(mary, match, '1-0');
    const [news] = await heard(page, 1);
    await untilQuiet();

    expect(JSON.parse(news as string)).toEqual({
      channel: expect.stringMatching(/^person:/),
      changes: [{ type: 'picks.updated', id: pool.id }],
    });
    expect(admins.news()).toEqual([]);
  });

  it('tell the pools of a season when its matches change, the keeper once, and no other pool', async () => {
    const other = await addCup(keeper, '2032');
    const headers = await headersOf('mary@example.com', 'Mary');
    await makePool(callWith(headers), other.season.id, 'Later');
    const ofKeeper = await headersOf(keeperEmail);
    await makePool(callWith(ofKeeper), cup.season.id, 'The keeper plays too');
    const inPool = await openStream(await headersOf('ada@example.com'));
    const elsewhere = await openStream(headers);
    const keepers = await openStream(ofKeeper);

    await addMatch(cup, inHours(1));
    const [toMember] = await heard(inPool, 1);
    const [toKeeper] = await heard(keepers, 1);
    await untilQuiet();

    const changes = [{ type: 'season.updated', id: cup.season.id }];
    expect(JSON.parse(toMember as string)).toEqual({
      channel: `season:${cup.season.id}`,
      changes,
    });
    expect(JSON.parse(toKeeper as string)).toEqual({ channel: 'seasons', changes });
    expect([inPool, keepers, elsewhere].map((stream) => stream.news().length)).toEqual([1, 1, 0]);
  });
});

describe('the logs', () => {
  it('name the pool and the match of a pick, and never what it says', async () => {
    const match = await addMatch(cup, inHours(1));

    await pick(ada, match, '2-1');

    expect(logs.find('pick.saved').at(-1)).toEqual({
      level: 'info',
      timestamp: expect.any(String),
      service: 'gpool-api',
      reqId: expect.any(String),
      event: 'pick.saved',
      poolId: pool.id,
      matchId: match.id,
    });
    expect(JSON.stringify(logs.lines)).not.toMatch(/"(home|away)"/);
  });
});
