import type { Database } from '@zigordev/events';
import { expectProblem } from '@zigordev/test/app';
import { and, eq } from 'drizzle-orm';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addBracketCup,
  addKnockout,
  type BracketCup,
  type BracketTeam,
  type GroupName,
  groupIn,
  type Order,
  putOrder,
  putWinner,
} from '../../../test/bracket.ts';
import { addLeague, addMatch, clearMatchData, hoursAgo, inHours } from '../../../test/cup.ts';
import { whileOpen } from '../../../test/locks.ts';
import { putInPool } from '../../../test/picks.ts';
import { makePool, read } from '../../../test/pools.ts';
import { type Call, keeperEmail, type Method, useSignedInApp } from '../../../test/signed-in.ts';
import { heard, untilQuiet, useStreams } from '../../../test/streams.ts';
import {
  groupPicks,
  matches,
  poolMembers,
  pools,
  roundLocks,
  stages,
  teams,
  winnerPicks,
} from '../../db/schema.ts';
import type { Match, MatchDetail } from '../matches/schemas.ts';
import type { PicksLock } from '../picks/lock.ts';
import type { Pool } from '../pools/schemas.ts';
import type { Rules } from '../rules/schemas.ts';
import type { RoundKind } from '../seasons/formats.ts';
import type { BracketPicks, PickedTree } from './schemas.ts';

type Expected = Parameters<typeof expectProblem>[1];

const { server, logs, nobody, callWith, headersOf, signIn } = useSignedInApp();
const openStream = useStreams(server);
const missing = '0190d4c2-0000-7000-8000-000000000000';
const anHour = 3_600_000;
const orderOfA: Order = ['Spain', 'Italy', 'Croatia', 'Albania'];
let keeper: Call;
let ada: Call;
let grace: Call;
let cup: BracketCup;
let opener: Match;
let knockout: Match[];
let pool: Pool;

beforeAll(async () => {
  keeper = await signIn(keeperEmail);
  ada = await signIn('ada@example.com', 'Ada');
  grace = await signIn('grace@example.com', 'Grace');
});

beforeEach(async () => {
  cup = await addBracketCup(keeper);
  opener = await addMatch(cup, inHours(500));
  knockout = await addKnockout(cup);
  pool = await makePool(ada, cup.season.id);
});

afterEach(async () => {
  vi.useRealTimers();
  await clearMatchData(server.app);
});

function bracketFor(person: Call, { id }: Pool = pool): Promise<BracketPicks> {
  return read<BracketPicks>(person, `/api/v1/pools/${id}/bracket-picks`);
}

async function treeFor(person: Call, where: Pool = pool): Promise<PickedTree> {
  return (await bracketFor(person, where)).tree as PickedTree;
}

function pickOf(order: Order, wildCard = false) {
  return { teamIds: order.map((name) => name && cup.team(name).id), wildCard };
}

function match(number: number): Match {
  return knockout.find((one) => one.number === number) as Match;
}

function saveOrder(person: Call, group: GroupName, order: Order, wildCard = false) {
  return putOrder(person, pool, groupIn(cup, group), pickOf(order, wildCard));
}

function saveWinner(person: Call, number: number, team: BracketTeam) {
  return putWinner(person, pool, match(number).id, cup.team(team).id);
}

async function move({ id }: Match, kickOff: string): Promise<void> {
  const response = await keeper('PATCH', `/api/v1/matches/${id}`, { kickOff });
  expect(response.statusCode).toBe(200);
}

async function change({ id }: Pick<Match, 'id'>, values: object): Promise<void> {
  const response = await keeper('PATCH', `/api/v1/matches/${id}`, values);
  expect(response.statusCode).toBe(200);
}

async function ordersFor(person: Call, where: Pool = pool): Promise<Record<string, Order | null>> {
  const { groups } = await treeFor(person, where);
  const named = new Map(
    groups.flatMap((group) => group.teams.map(({ id, names }) => [id, names.en as BracketTeam]))
  );
  return Object.fromEntries(
    groups.map(({ name, pick }) => [
      name,
      pick?.teamIds.map((id) => (id === null ? null : (named.get(id) as BracketTeam))) ?? null,
    ])
  );
}

async function winnersFor(person: Call, where: Pool = pool): Promise<Record<string, string>> {
  const { rounds } = await treeFor(person, where);
  return Object.fromEntries(
    rounds.flatMap((round) =>
      round.matches.flatMap(({ number, pick }) => (pick ? [[number, pick.teamId]] : []))
    )
  );
}

function savedAt(response: Awaited<ReturnType<Call>>): number {
  return Date.parse(response.json().updatedAt);
}

function pointersOf(problem: { readonly params: Readonly<Record<string, unknown>> }): string[] {
  return (problem.params.errors as { pointer: string }[]).map((error) => error.pointer);
}

describe('who reaches the brackets of a pool', () => {
  it.each<[Method, string, () => string, () => unknown]>([
    ['GET', 'the bracket', () => 'bracket-picks', () => undefined],
    ['PUT', 'a group', () => `group-picks/${groupIn(cup, 'A')}`, () => pickOf(orderOfA)],
    [
      'PUT',
      'a winner',
      () => `winner-picks/${match(25).id}`,
      () => ({ teamId: cup.team('Spain').id }),
    ],
  ])('is its members only: %s %s', async (method, _, pathTo, bodyOf) => {
    await makePool(grace, cup.season.id, 'Family');
    const url = `/api/v1/pools/${pool.id}/${pathTo()}`;
    const body = bodyOf();

    expectProblem(await nobody(method, url, body), { status: 401, code: 'auth.unauthenticated' });
    expectProblem(await grace(method, url, body), { status: 404, code: 'pool.not_found' });
    expect((await ada(method, url, body)).statusCode).toBe(200);

    await move(opener, hoursAgo(1));

    expectProblem(await grace(method, url, body), { status: 404, code: 'pool.not_found' });
  });
});

describe('GET /api/v1/pools/{poolId}/bracket-picks', () => {
  it('gives the groups with their teams, and the rounds with where each team comes from', async () => {
    const group = (name: GroupName, ...inGroup: BracketTeam[]) => ({
      id: groupIn(cup, name),
      name,
      teams: inGroup.map((team) => cup.team(team)),
      pick: null,
    });
    const round = (kind: RoundKind, position: number, ...numbers: number[]) => ({
      id: cup.round(kind),
      kind,
      position,
      matches: numbers.map(match).map(({ id, number, kickOff, homeOrigin, awayOrigin }) => ({
        id,
        number,
        kickOff,
        homeTeam: null,
        awayTeam: null,
        homeOrigin,
        awayOrigin,
        pick: null,
      })),
    });

    expect(await bracketFor(ada)).toEqual({
      asOf: expect.any(String),
      locksAt: opener.kickOff,
      open: true,
      tree: {
        groups: [
          group('A', 'Spain', 'Croatia', 'Italy', 'Albania'),
          group('B', 'Germany', 'Scotland', 'Hungary', 'Switzerland'),
          group('C', 'Norway', 'Ireland', 'Wales', 'Finland'),
          group('D', 'Portugal', 'Greece', 'Iceland', 'Malta'),
        ],
        rounds: [
          round('quarter_finals', 1, 25, 26, 27, 28),
          round('semi_finals', 2, 29, 30),
          round('third_place', 3, 31),
          round('final', 4, 32),
        ],
      },
    } satisfies BracketPicks);
    expect(match(25)).toMatchObject({ homeOrigin: '1A', awayOrigin: '2B' });
  });

  it('is of one person in one pool', async () => {
    const family = await makePool(ada, cup.season.id, 'Family');
    await putInPool(server.app, grace, pool);

    expect((await saveOrder(ada, 'A', orderOfA, true)).statusCode).toBe(200);
    expect((await saveWinner(ada, 25, 'Spain')).statusCode).toBe(200);

    expect(await ordersFor(ada)).toEqual({ A: orderOfA, B: null, C: null, D: null });
    expect(await winnersFor(ada)).toEqual({ 25: cup.team('Spain').id });
    for (const [person, where] of [
      [grace, pool],
      [ada, family],
    ] as const) {
      expect(await ordersFor(person, where)).toEqual({ A: null, B: null, C: null, D: null });
      expect(await winnersFor(person, where)).toEqual({});
    }
  });

  it('has no tree while a team or the place of a match is missing, and keeps what was picked', async () => {
    expect((await saveOrder(ada, 'A', orderOfA)).statusCode).toBe(200);
    const closed = { locksAt: opener.kickOff, open: false, tree: null };

    await change(match(25), { number: null });
    expect(await bracketFor(ada)).toMatchObject(closed);

    await change(match(25), { number: 25 });
    expect(await ordersFor(ada)).toMatchObject({ A: orderOfA });

    await keeper('DELETE', `/api/v1/teams/${cup.team('Malta').id}`);
    expect(await bracketFor(ada)).toMatchObject(closed);
  });

  it('has no moment to lock at before the first match is there', async () => {
    const later = await addBracketCup(keeper, '2032');
    const early = await makePool(ada, later.season.id, 'Early birds');

    expect(await bracketFor(ada, early)).toEqual({
      asOf: expect.any(String),
      locksAt: null,
      open: false,
      tree: null,
    });

    const teamIds = orderOfA.map((name) => name && later.team(name).id);
    const saved = await putOrder(ada, early, groupIn(later, 'A'), { teamIds, wildCard: false });
    expect(saved.statusCode).toBe(200);
  });

  it('starts with the teams of the first round when the season has no groups', async () => {
    const table = and(eq(stages.seasonId, cup.season.id), eq(stages.kind, 'table'));
    await server.app.db.delete(stages).where(table);
    const drawn: (readonly [number, BracketTeam, BracketTeam])[] = [
      [25, 'Spain', 'Germany'],
      [26, 'Norway', 'Portugal'],
      [27, 'Italy', 'Malta'],
      [28, 'Wales', 'Greece'],
    ];
    for (const [number] of drawn) {
      await change(match(number), { homeOrigin: null, awayOrigin: null });
    }
    expect((await bracketFor(ada)).tree).toBeNull();

    for (const [number, home] of drawn) {
      await change(match(number), { homeTeamId: cup.team(home).id });
    }
    expect((await bracketFor(ada)).tree).toBeNull();

    for (const [number, , away] of drawn) {
      await change(match(number), { awayTeamId: cup.team(away).id });
    }

    const { locksAt, open, tree } = await bracketFor(ada);
    expect({ locksAt, open }).toEqual({ locksAt: match(25).kickOff, open: true });
    expect(tree?.groups).toEqual([]);
    expect(tree?.rounds[0]?.matches[0]).toMatchObject({
      homeTeam: { names: { en: 'Spain' } },
      awayTeam: { names: { en: 'Germany' } },
    });
  });

  it('counts by the clock of the database, also when that of the API is wrong', async () => {
    for (const [kickOff, open] of [
      [inHours(1), true],
      [hoursAgo(1), false],
    ] as const) {
      await move(opener, kickOff);
      for (const wrongBy of [-2 * anHour, 2 * anHour]) {
        vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + wrongBy });
        const bracket = await bracketFor(ada);
        const saved = await saveWinner(ada, 25, 'Spain');
        vi.useRealTimers();

        expect(Math.abs(Date.parse(bracket.asOf) - Date.now())).toBeLessThan(anHour);
        expect(bracket.open).toBe(open);
        expect(saved.statusCode).toBe(open ? 200 : 409);
      }
    }
  });
});

describe('a pool that does not play the bracket', () => {
  function expectNotPlayed(answer: Awaited<ReturnType<Call>>, poolId: string): void {
    const problem = expectProblem(answer, { status: 404, code: 'bracket.not_played' });
    expect(problem.params).toEqual({ poolId });
  }

  it('has none, and takes no picks for one', async () => {
    const scores = await makePool(ada, cup.season.id, 'Scores only', 'simple');

    for (const answer of [
      await ada('GET', `/api/v1/pools/${scores.id}/bracket-picks`),
      await putOrder(ada, scores, groupIn(cup, 'A'), pickOf(orderOfA)),
      await putWinner(ada, scores, match(25).id, cup.team('Spain').id),
    ]) {
      expectNotPlayed(answer, scores.id);
    }
    expect(await server.app.db.$count(groupPicks)).toBe(0);
    expect(await server.app.db.$count(winnerPicks)).toBe(0);
  });

  it('is every pool of a league, where nobody is knocked out', async () => {
    const league = await addLeague(server.app, keeper);
    const { id } = await makePool(ada, league.id, 'League', 'classic');

    expectNotPlayed(await ada('GET', `/api/v1/pools/${id}/bracket-picks`), id);
  });

  it('keeps the brackets for when it plays it again', async () => {
    const url = `/api/v1/pools/${pool.id}`;
    expect((await saveOrder(ada, 'A', orderOfA)).statusCode).toBe(200);
    const { bracket, ...without } = await read<Rules>(ada, `${url}/rules`);

    expect((await ada('PUT', `${url}/rules`, without)).statusCode).toBe(200);
    expectNotPlayed(await ada('GET', `${url}/bracket-picks`), pool.id);

    expect((await ada('PUT', `${url}/rules`, { ...without, bracket })).statusCode).toBe(200);
    expect(await ordersFor(ada)).toMatchObject({ A: orderOfA });
  });
});

describe('PUT /api/v1/pools/{poolId}/group-picks/{groupId}', () => {
  it('saves the order, and a second one takes its place', async () => {
    const response = await saveOrder(ada, 'A', orderOfA);

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      groupId: groupIn(cup, 'A'),
      ...pickOf(orderOfA),
      updatedAt: expect.any(String),
    });

    const changed: Order = ['Italy', null, 'Croatia', null];
    const second = await saveOrder(ada, 'A', changed, true);
    expect(second.statusCode).toBe(200);
    expect((await treeFor(ada)).groups[0]?.pick).toEqual({
      ...pickOf(changed, true),
      updatedAt: second.json().updatedAt,
    });
    expect(savedAt(second)).toBeGreaterThan(savedAt(response));
    expect(await server.app.db.$count(groupPicks)).toBe(1);
  });

  it('answers 400 naming every field that is wrong', async () => {
    const [spain, ...others] = pickOf(orderOfA).teamIds;
    const wrong = [
      [{}, ['/teamIds', '/wildCard']],
      [{ teamIds: [], wildCard: 'yes' }, ['/teamIds', '/wildCard']],
      [{ teamIds: ['Spain', ...others], wildCard: false }, ['/teamIds/0']],
      [{ teamIds: [spain, spain, null, null], wildCard: false }, ['/teamIds']],
      [{ ...pickOf(orderOfA), points: 3 }, ['/points']],
    ] as const;

    for (const [body, pointers] of wrong) {
      const problem = expectProblem(await putOrder(ada, pool, groupIn(cup, 'A'), body), {
        status: 400,
        code: 'request.invalid',
      });
      expect(pointersOf(problem)).toEqual(pointers);
    }
    expect(await ordersFor(ada)).toMatchObject({ A: null });
  });

  it('answers 404 to no group, to one of another season, and to the one table of a league', async () => {
    const other = await addBracketCup(keeper, '2032');
    const league = await addLeague(server.app, keeper);
    const inLeague = await makePool(ada, league.id, 'League');

    for (const [where, groupId] of [
      [pool, missing],
      [pool, groupIn(other, 'A')],
      [inLeague, league.stages[0]?.groups[0]?.id as string],
    ] as const) {
      const problem = expectProblem(await putOrder(ada, where, groupId, pickOf(orderOfA)), {
        status: 404,
        code: 'group.not_found',
      });
      expect(problem.params).toEqual({ groupId });
    }
  });

  it('answers 409 to teams that the group does not have, and to more or fewer places', async () => {
    const orders: Order[] = [
      ['Spain', 'Germany', null, null],
      ['Spain', 'Italy', 'Croatia'],
      ['Spain', 'Italy', 'Croatia', 'Albania', null],
    ];

    for (const order of orders) {
      expectProblem(await saveOrder(ada, 'A', order), {
        status: 409,
        code: 'bracket.teams_changed',
      });
    }
    expect(await ordersFor(ada)).toMatchObject({ A: null });
  });
});

describe('PUT /api/v1/pools/{poolId}/winner-picks/{matchId}', () => {
  it('saves the winner, and a second one takes its place', async () => {
    const response = await saveWinner(ada, 25, 'Spain');

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      matchId: match(25).id,
      teamId: cup.team('Spain').id,
      updatedAt: expect.any(String),
    });

    const second = await saveWinner(ada, 25, 'Germany');
    expect(second.statusCode).toBe(200);
    expect((await treeFor(ada)).rounds[0]?.matches[0]?.pick).toEqual({
      teamId: cup.team('Germany').id,
      updatedAt: second.json().updatedAt,
    });
    expect(savedAt(second)).toBeGreaterThan(savedAt(response));
    expect(await server.app.db.$count(winnerPicks)).toBe(1);
  });

  it('keeps a winner that does not reach its match in this bracket', async () => {
    expect((await saveWinner(ada, 32, 'Malta')).statusCode).toBe(200);

    expect(await winnersFor(ada)).toEqual({ 32: cup.team('Malta').id });
  });

  it('answers 400 naming every field that is wrong', async () => {
    const url = `/api/v1/pools/${pool.id}/winner-picks/${match(25).id}`;

    for (const [body, pointers] of [
      [{}, ['/teamId']],
      [{ teamId: null }, ['/teamId']],
      [{ teamId: 'Spain', home: 1 }, ['/teamId', '/home']],
    ] as const) {
      const problem = expectProblem(await ada('PUT', url, body), {
        status: 400,
        code: 'request.invalid',
      });
      expect(pointersOf(problem)).toEqual(pointers);
    }
  });

  it('answers 404 to no match, to one of a group, and to one that the pool does not follow', async () => {
    const other = await addBracketCup(keeper, '2032');
    const [elsewhere] = await addKnockout(other);

    for (const matchId of [missing, opener.id, elsewhere?.id as string]) {
      const problem = expectProblem(await putWinner(ada, pool, matchId, cup.team('Spain').id), {
        status: 404,
        code: 'match.not_found',
      });
      expect(problem.params).toEqual({ matchId });
    }
  });

  it('answers 409 to a team that does not take part', async () => {
    const other = await addBracketCup(keeper, '2032');

    for (const teamId of [missing, other.team('Spain').id]) {
      expectProblem(await putWinner(ada, pool, match(25).id, teamId), {
        status: 409,
        code: 'bracket.teams_changed',
      });
    }
  });
});

describe('when a bracket locks', () => {
  async function expectLocked(): Promise<void> {
    const answers = [
      await saveOrder(ada, 'A', [...orderOfA].reverse()),
      await saveWinner(ada, 25, 'Germany'),
    ];
    for (const answer of answers) {
      const problem = expectProblem(answer, { status: 409, code: 'bracket.locked' });
      expect(problem.params).toEqual({ poolId: pool.id });
    }
    expect((await bracketFor(ada)).open).toBe(false);
    expect(await ordersFor(ada)).toMatchObject({ A: orderOfA });
    expect(await winnersFor(ada)).toEqual({ 25: cup.team('Spain').id });
  }

  async function lockAt(picksLock: PicksLock, { id }: Pool = pool): Promise<void> {
    const response = await ada('PATCH', `/api/v1/pools/${id}`, { picksLock });
    expect(response.statusCode).toBe(200);
  }

  async function lockedSince(date: string, where: Pool = pool): Promise<void> {
    await lockAt({ at: 'date', date: inHours(1) }, where);
    await server.app.db
      .update(pools)
      .set({ picksLockAt: new Date(date) })
      .where(eq(pools.id, where.id));
  }

  beforeEach(async () => {
    expect((await saveOrder(ada, 'A', orderOfA)).statusCode).toBe(200);
    expect((await saveWinner(ada, 25, 'Spain')).statusCode).toBe(200);
  });

  it('is the first kick-off of the season, wherever that match belongs, and follows it', async () => {
    await move(opener, inHours(900));
    expect((await bracketFor(ada)).locksAt).toBe(match(25).kickOff);

    const started = hoursAgo(1);
    await move(opener, started);
    expect((await bracketFor(ada)).locksAt).toBe(started);
    await expectLocked();

    await move(opener, inHours(1));
    expect((await saveWinner(ada, 25, 'Germany')).statusCode).toBe(200);
  });

  it('is the date of a pool that locks earlier', async () => {
    const date = inHours(40);
    await lockAt({ at: 'date', date });
    expect(await bracketFor(ada)).toMatchObject({ locksAt: date, open: true });

    await lockedSince(hoursAgo(1));
    await expectLocked();
  });

  it.each([
    ['an order', winnerPicks],
    ['a winner', groupPicks],
  ])(
    'has passed for good once somebody has picked %s, whatever an admin chooses then',
    async (_, others) => {
      await server.app.db.delete(others);
      const passed = hoursAgo(1);
      await lockedSince(passed);

      await lockAt({ at: 'kick_off' });

      expect(await bracketFor(ada)).toMatchObject({ locksAt: passed, open: false });
      const kept = await server.app.db.select({ roundId: roundLocks.roundId }).from(roundLocks);
      expect(kept).toEqual([{ roundId: opener.roundId }]);
    }
  );

  it('comes again when nobody in this pool has a bracket yet', async () => {
    const family = await makePool(ada, cup.season.id, 'Family');
    await lockedSince(hoursAgo(1), family);

    await lockAt({ at: 'kick_off' }, family);

    expect(await bracketFor(ada, family)).toMatchObject({ locksAt: opener.kickOff, open: true });
  });
});

describe('a bracket whose season or pool changes', () => {
  it.each<[string, (tx: Database) => Promise<unknown>, Expected]>([
    [
      'the match goes',
      async (tx) => tx.delete(matches).where(eq(matches.id, match(25).id)),
      { status: 404, code: 'match.not_found' },
    ],
    [
      'the team goes',
      async (tx) => tx.delete(teams).where(eq(teams.id, cup.team('Malta').id)),
      { status: 409, code: 'bracket.teams_changed' },
    ],
    [
      'the person is taken out of the pool',
      async (tx) => tx.delete(poolMembers).where(eq(poolMembers.id, pool.memberId)),
      { status: 404, code: 'pool.not_found' },
    ],
  ])('takes no winner while %s', async (_, before, problem) => {
    const [response] = await whileOpen(server.app, {
      before,
      calls: [() => saveWinner(ada, 25, 'Malta')],
    });

    expectProblem(response, problem);
    expect(await server.app.db.$count(winnerPicks)).toBe(0);
  });

  it('loses the picks of a match, a team or a person that goes, and no others', async () => {
    await putInPool(server.app, grace, pool);
    for (const person of [ada, grace]) {
      expect((await saveOrder(person, 'D', ['Malta', 'Greece', null, null])).statusCode).toBe(200);
      expect((await saveWinner(person, 25, 'Spain')).statusCode).toBe(200);
      expect((await saveWinner(person, 26, 'Malta')).statusCode).toBe(200);
      expect((await saveWinner(person, 27, 'Germany')).statusCode).toBe(200);
    }

    expect(await read(keeper, `/api/v1/matches/${match(27).id}`)).toMatchObject({
      pickCount: 0,
      winnerPickCount: 2,
    } satisfies Partial<MatchDetail>);
    await keeper('DELETE', `/api/v1/matches/${match(27).id}`);
    await keeper('DELETE', `/api/v1/teams/${cup.team('Malta').id}`);
    const { memberId } = await read<Pool>(grace, `/api/v1/pools/${pool.id}`);
    await server.app.db.delete(poolMembers).where(eq(poolMembers.id, memberId));

    const left = await server.app.db.select().from(winnerPicks);
    expect(left).toMatchObject([{ memberId: pool.memberId, matchId: match(25).id }]);
    expect(await server.app.db.$count(groupPicks)).toBe(1);
  });
});

describe('the live updates', () => {
  it('tell the other pages of the person about each pick, and nobody else', async () => {
    const headers = await headersOf('mary@example.com', 'Mary');
    const mary = callWith(headers);
    await putInPool(server.app, mary, pool);
    const page = await openStream(headers);
    const admins = await openStream(await headersOf('ada@example.com'));

    await saveOrder(mary, 'A', orderOfA);
    await heard(page, 1);
    await saveWinner(mary, 25, 'Spain');
    const news = await heard(page, 2);
    await untilQuiet();

    for (const one of news) {
      expect(JSON.parse(one)).toEqual({
        channel: expect.stringMatching(/^person:/),
        changes: [{ type: 'picks.updated', id: pool.id }],
      });
    }
    expect(admins.news()).toEqual([]);
  });
});

describe('the logs', () => {
  it('name the pool with the group or the match of a pick, and never what it says', async () => {
    await saveOrder(ada, 'A', orderOfA);
    await saveWinner(ada, 25, 'Spain');

    const line = (event: string, ids: object) => ({
      level: 'info',
      timestamp: expect.any(String),
      service: 'gpool-api',
      reqId: expect.any(String),
      event,
      poolId: pool.id,
      ...ids,
    });
    expect(logs.find('group_pick.saved').at(-1)).toEqual(
      line('group_pick.saved', { groupId: groupIn(cup, 'A') })
    );
    expect(logs.find('winner_pick.saved').at(-1)).toEqual(
      line('winner_pick.saved', { matchId: match(25).id })
    );
    expect(JSON.stringify(logs.lines)).not.toContain(cup.team('Italy').id);
  });
});
