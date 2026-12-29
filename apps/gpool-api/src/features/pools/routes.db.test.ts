import { expectProblem } from '@zigordev/test/app';
import { eq, sql } from 'drizzle-orm';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { addCup, type Cup, clearMatchData, hoursAgo, whileSeasonGoes } from '../../../test/cup.ts';
import { type Call, keeperEmail, useSignedInApp } from '../../../test/signed-in.ts';
import { heard, useStreams } from '../../../test/streams.ts';
import { matches, poolMembers, pools, results } from '../../db/schema.ts';
import { poolsRepository } from './repository.ts';
import type { OpenSeason, Pool, PoolChange, PoolMember } from './schemas.ts';

interface List<Item> {
  readonly items: Item[];
  readonly nextCursor?: string;
}

const { server, logs, nobody, callWith, headersOf, signIn } = useSignedInApp();
const openStream = useStreams(server);
const missing = '0190d4c2-0000-7000-8000-000000000000';
let keeper: Call;
let ada: Call;
let grace: Call;
let cup: Cup;

beforeAll(async () => {
  keeper = await signIn(keeperEmail);
  ada = await signIn('ada@example.com');
  grace = await signIn('grace@example.com');
});

beforeEach(async () => {
  cup = await addCup(keeper);
});

afterEach(async () => {
  await clearMatchData(server.app);
});

async function makePool(person: Call, name = 'Office pool', seasonId = cup.season.id) {
  const response = await person('POST', '/api/v1/pools', { name, seasonId });
  expect(response.statusCode).toBe(201);
  return response.json() as Pool;
}

async function read<Item>(person: Call, url: string): Promise<List<Item>> {
  const response = await person('GET', url);
  expect(response.statusCode).toBe(200);
  return response.json() as List<Item>;
}

async function idOf(person: Call): Promise<string> {
  return ((await person('GET', '/api/v1/me')).json() as { id: string }).id;
}

async function join(person: Call, poolId: string): Promise<void> {
  const userId = await idOf(person);
  await server.app.db.insert(poolMembers).values({ poolId, userId, role: 'member' });
}

async function playEveryMatch({ season }: Cup): Promise<void> {
  const { db } = server.app;
  for (const round of season.stages.flatMap((stage) => stage.rounds)) {
    const played = await db
      .insert(matches)
      .values(
        Array.from({ length: round.matchCount }, () => ({
          roundId: round.id,
          kickOff: new Date(hoursAgo(48)),
        }))
      )
      .returning({ matchId: matches.id });
    await db
      .insert(results)
      .values(played.map(({ matchId }) => ({ matchId, homeGoals: 1, awayGoals: 0 })));
  }
}

function pointersOf(problem: { readonly params: Readonly<Record<string, unknown>> }): string[] {
  return (problem.params.errors as { pointer: string }[]).map((error) => error.pointer);
}

describe('who reaches the pools', () => {
  it.each([
    ['GET', '/api/v1/open-seasons'],
    ['GET', '/api/v1/pools'],
    ['POST', '/api/v1/pools'],
    ['GET', `/api/v1/pools/${missing}`],
    ['GET', `/api/v1/pools/${missing}/members`],
    ['GET', `/api/v1/pools/${missing}/changes`],
  ] as const)('%s %s answers 401 to nobody', async (method, url) => {
    expectProblem(await nobody(method, url), { status: 401, code: 'auth.unauthenticated' });
  });

  it.each(['', '/members', '/changes'])(
    'answers 404 on /pools/{poolId}%s to anyone but its members, as for a pool that is not there',
    async (page) => {
      const pool = await makePool(ada);

      expect((await ada('GET', `/api/v1/pools/${pool.id}${page}`)).statusCode).toBe(200);
      for (const poolId of [pool.id, missing]) {
        const problem = expectProblem(await grace('GET', `/api/v1/pools/${poolId}${page}`), {
          status: 404,
          code: 'pool.not_found',
        });
        expect(problem.params).toEqual({ poolId });
      }
      expectProblem(await ada('GET', `/api/v1/pools/office${page}`), {
        status: 400,
        code: 'request.invalid',
      });
    }
  );
});

describe('POST /api/v1/pools', () => {
  it('makes a pool of the season, with its maker as the first admin and the first line of History', async () => {
    const response = await ada('POST', '/api/v1/pools', {
      name: ' Office pool ',
      seasonId: cup.season.id,
    });

    expect(response.statusCode).toBe(201);
    const pool = response.json() as Pool;
    expect(pool).toEqual({
      id: expect.any(String),
      shortId: expect.stringMatching(/^[2-9b-z]{8}$/),
      name: 'Office pool',
      season: { id: cup.season.id, name: '2028', competition: cup.season.competition },
      memberCount: 1,
      role: 'admin',
      joinedAt: pool.createdAt,
      createdAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/),
      updatedAt: pool.createdAt,
    });
    expect(response.headers.location).toBe(`/api/v1/pools/${pool.id}`);
    expect((await ada('GET', `/api/v1/pools/${pool.id}`)).json()).toEqual(pool);
    expect(await read<PoolMember>(ada, `/api/v1/pools/${pool.id}/members`)).toEqual({
      items: [
        { id: expect.any(String), name: 'Ada Lovelace', role: 'admin', joinedAt: pool.createdAt },
      ],
    });
    expect(await read<PoolChange>(ada, `/api/v1/pools/${pool.id}/changes`)).toEqual({
      items: [
        {
          id: expect.any(String),
          kind: 'pool_made',
          by: 'Ada Lovelace',
          createdAt: pool.createdAt,
        },
      ],
    });
    expect(logs.find('pool.created')).toContainEqual(
      expect.objectContaining({ poolId: pool.id, seasonId: cup.season.id })
    );
  });

  it('answers 400 and names every invalid field', async () => {
    const wrong = await ada('POST', '/api/v1/pools', { name: ' ', seasonId: 'euro', prize: 100 });
    const long = await ada('POST', '/api/v1/pools', {
      name: 'x'.repeat(51),
      seasonId: cup.season.id,
    });

    const problem = expectProblem(wrong, { status: 400, code: 'request.invalid' });
    expect(pointersOf(problem).sort()).toEqual(['/name', '/prize', '/seasonId']);
    expect(pointersOf(expectProblem(long, { status: 400, code: 'request.invalid' }))).toEqual([
      '/name',
    ]);
  });

  it('answers 400 to a season that is not there, is over or goes at the same moment', async () => {
    const over = await addCup(keeper, '2024');
    await playEveryMatch(over);
    const leaving = await addCup(keeper, '2032');

    const answers = [
      await ada('POST', '/api/v1/pools', { name: 'Office', seasonId: missing }),
      await ada('POST', '/api/v1/pools', { name: 'Office', seasonId: over.season.id }),
      await whileSeasonGoes(server.app, leaving.season.id, () =>
        ada('POST', '/api/v1/pools', { name: 'Office', seasonId: leaving.season.id })
      ),
    ];

    for (const answer of answers) {
      const problem = expectProblem(answer, { status: 400, code: 'request.invalid' });
      expect(problem.params.errors).toMatchObject([{ pointer: '/seasonId', code: 'not_open' }]);
    }
    expect(await server.app.db.$count(pools)).toBe(0);
  });

  it('answers 409 to a person who is in 50 pools', async () => {
    const userId = await idOf(ada);
    await server.app.db.execute(sql`
      WITH made AS (
        INSERT INTO pools (short_id, name, season_id)
        SELECT 'full-' || number, 'Pool ' || number, ${cup.season.id}::uuid
        FROM generate_series(1, 50) AS number
        RETURNING id
      )
      INSERT INTO pool_members (pool_id, user_id, role) SELECT id, ${userId}::uuid, 'member' FROM made
    `);

    const response = await ada('POST', '/api/v1/pools', {
      name: 'One more',
      seasonId: cup.season.id,
    });

    const problem = expectProblem(response, { status: 409, code: 'pool.too_many' });
    expect(problem.params).toEqual({ most: 50 });
    expect((await read<Pool>(ada, '/api/v1/pools?limit=100')).items).toHaveLength(50);
    expect((await makePool(grace)).role).toBe('admin');
  });
});

describe('the live updates of a person', () => {
  it('tell them about a new pool of theirs, and nobody else', async () => {
    const headers = await headersOf('mary@example.com');
    const mary = callWith(headers);
    const stream = await openStream(headers);
    const other = await openStream(await headersOf('edith@example.com'));

    const pool = await makePool(mary);
    const [news] = await heard(stream, 1);

    expect(JSON.parse(news as string)).toEqual({
      channel: `person:${await idOf(mary)}`,
      changes: [{ type: 'pool.created', id: pool.id }],
    });
    expect(other.status).toBe(200);
    expect(other.news()).toEqual([]);
  });
});

describe('the short id of a pool', () => {
  it('is another one when the first is taken, and the pool is not made when none is free', async () => {
    const userId = await idOf(ada);
    const pool = { name: 'Office', seasonId: cup.season.id };
    const ids = ['taken', 'taken', 'free'];
    const repository = poolsRepository(server.app.db, () => ids.shift() ?? 'taken');

    await repository.create(pool, userId);
    const second = await repository.create(pool, userId);

    expect((await repository.find(second, userId))?.shortId).toBe('free');
    await expect(repository.create(pool, userId)).rejects.toThrow('No free short id');
    expect(await server.app.db.$count(pools)).toBe(2);
  });
});

describe('GET /api/v1/pools', () => {
  it('lists the pools of the person, the last one joined first, a page at a time', async () => {
    const first = await makePool(ada, 'First');
    const second = await makePool(grace, 'Second');
    const third = await makePool(ada, 'Third');
    await makePool(grace, 'Not hers');
    await join(ada, second.id);

    const page = await read<Pool>(ada, '/api/v1/pools?limit=2');
    const rest = await read<Pool>(ada, `/api/v1/pools?limit=2&cursor=${page.nextCursor}`);

    expect(page.items).toEqual([
      {
        ...second,
        memberCount: 2,
        role: 'member',
        joinedAt: expect.stringMatching(/Z$/),
      },
      third,
    ]);
    expect(rest).toEqual({ items: [first] });
  });

  it('is empty for a person who is in none', async () => {
    await makePool(ada);

    expect(await read<Pool>(grace, '/api/v1/pools')).toEqual({ items: [] });
  });
});

describe('GET /api/v1/pools/{poolId}/members', () => {
  it('lists whoever came first at the top, a page at a time, and never an address', async () => {
    const pool = await makePool(ada);
    await join(grace, pool.id);

    const page = await read<PoolMember>(grace, `/api/v1/pools/${pool.id}/members?limit=1`);
    const rest = await grace(
      'GET',
      `/api/v1/pools/${pool.id}/members?limit=1&cursor=${page.nextCursor}`
    );

    expect(page.items).toMatchObject([{ name: 'Ada Lovelace', role: 'admin' }]);
    expect(rest.json()).toEqual({
      items: [
        {
          id: expect.any(String),
          name: 'Ada Lovelace',
          role: 'member',
          joinedAt: expect.any(String),
        },
      ],
    });
    expect(rest.body).not.toContain('example.com');
  });
});

describe('GET /api/v1/open-seasons', () => {
  it('lists the seasons with a match still to play, the newest first, to anyone signed in', async () => {
    const over = await addCup(keeper, '2024');
    await playEveryMatch(over);
    const next = await addCup(keeper, '2032');

    const page = await read<OpenSeason>(ada, '/api/v1/open-seasons?limit=1');
    const rest = await read<OpenSeason>(
      ada,
      `/api/v1/open-seasons?limit=1&cursor=${page.nextCursor}`
    );

    expect(page.items).toEqual([
      {
        id: next.season.id,
        name: '2032',
        competition: next.season.competition,
        createdAt: next.season.createdAt,
        updatedAt: next.season.updatedAt,
      },
    ]);
    expect(rest.items.map(({ id }) => id)).toEqual([cup.season.id]);
    expect(rest.nextCursor).toBeUndefined();
  });

  it('keeps a season open until its last result is in', async () => {
    await playEveryMatch(cup);
    const [last] = await server.app.db.select().from(results).limit(1);
    await server.app.db.delete(results).where(eq(results.id, last?.id as string));

    const { items } = await read<OpenSeason>(ada, '/api/v1/open-seasons');

    expect(items.map(({ id }) => id)).toEqual([cup.season.id]);
  });
});

describe('DELETE /api/v1/seasons/{seasonId}', () => {
  it('answers 409 while a pool follows the season, and changes nothing', async () => {
    await cup.save(cup.planned(cup.round('matchday'), ['Spain', 'Croatia'], hoursAgo(3)));
    const pool = await makePool(ada);

    const refused = await keeper('DELETE', `/api/v1/seasons/${cup.season.id}`);

    const problem = expectProblem(refused, { status: 409, code: 'season.has_pools' });
    expect(problem.params).toEqual({ seasonId: cup.season.id });
    expect(await server.app.db.$count(matches)).toBe(1);
    await server.app.db.delete(pools).where(eq(pools.id, pool.id));
    expect((await keeper('DELETE', `/api/v1/seasons/${cup.season.id}`)).statusCode).toBe(204);
  });
});
