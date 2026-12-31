import { expectProblem } from '@zigordev/test/app';
import { sql } from 'drizzle-orm';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { addCup, clearMatchData } from '../../../test/cup.ts';
import { type Call, keeperEmail, useSignedInApp } from '../../../test/signed-in.ts';
import { seasonsRepository } from './repository.ts';
import type { Season, SeasonDetail } from './schemas.ts';

const { server, logs, nobody, signIn } = useSignedInApp();
const missing = '0190d4c2-0000-7000-8000-000000000000';
const euro = { en: 'European Championship', es: 'Eurocopa' };
const euro2028 = {
  competitionNames: euro,
  name: '2028',
  format: { teams: 24, thirdPlace: false },
};
let keeper: Call;
let stranger: Call;

beforeAll(async () => {
  keeper = await signIn(keeperEmail);
  stranger = await signIn('ada@example.com');
});

afterEach(async () => {
  await clearMatchData(server.app);
});

async function create(body: Record<string, unknown> = euro2028): Promise<SeasonDetail> {
  const response = await keeper('POST', '/api/v1/seasons', body);
  expect(response.statusCode).toBe(201);
  return response.json() as SeasonDetail;
}

async function count(table: 'competitions' | 'seasons' | 'stages' | 'rounds' | 'groups') {
  const result = await server.app.db.execute(
    sql`SELECT count(*)::int AS rows FROM ${sql.identifier(table)}`
  );
  return result.rows[0]?.rows;
}

function pointersOf(problem: { readonly params: Readonly<Record<string, unknown>> }): string[] {
  return (problem.params.errors as { pointer: string }[]).map((error) => error.pointer);
}

describe('who reaches the seasons', () => {
  it.each([
    ['GET', '/api/v1/seasons'],
    ['POST', '/api/v1/seasons'],
    ['GET', `/api/v1/seasons/${missing}`],
    ['PATCH', `/api/v1/seasons/${missing}`],
    ['DELETE', `/api/v1/seasons/${missing}`],
  ] as const)(
    '%s %s answers 401 to nobody, and 403 to anyone but the keeper',
    async (method, url) => {
      expectProblem(await nobody(method, url), { status: 401, code: 'auth.unauthenticated' });
      expectProblem(await stranger(method, url), { status: 403, code: 'auth.forbidden' });
    }
  );

  it('is what the account route tells the web app', async () => {
    expect((await keeper('GET', '/api/v1/me')).json()).toMatchObject({
      keeper: true,
      missingResults: 0,
    });
    expect((await stranger('GET', '/api/v1/me')).json()).toMatchObject({
      keeper: false,
      missingResults: 0,
    });
  });
});

describe('POST /api/v1/seasons', () => {
  it('makes the season of a new competition, with its groups and its rounds', async () => {
    const response = await keeper('POST', '/api/v1/seasons', {
      ...euro2028,
      name: ' 2028 ',
      competitionNames: { en: ' European Championship', es: 'Eurocopa ' },
    });

    expect(response.statusCode).toBe(201);
    const season = response.json() as SeasonDetail;
    expect(response.headers.location).toBe(`/api/v1/seasons/${season.id}`);
    expect(season).toMatchObject({
      name: '2028',
      competition: { names: euro },
      teamCount: 24,
      knownTeams: 0,
      matchCount: 51,
      teams: [],
    });
    const [table, knockout] = season.stages;
    expect(table?.kind).toBe('table');
    expect(table?.groups.map(({ name, teamCount }) => `${name}${teamCount}`)).toEqual([
      'A4',
      'B4',
      'C4',
      'D4',
      'E4',
      'F4',
    ]);
    expect(table?.rounds).toMatchObject([
      { kind: 'matchday', position: 1, matchCount: 12 },
      { kind: 'matchday', position: 2, matchCount: 12 },
      { kind: 'matchday', position: 3, matchCount: 12 },
    ]);
    expect(knockout).toMatchObject({
      kind: 'knockout',
      groups: [],
      rounds: [
        { kind: 'round_of_16', matchCount: 8 },
        { kind: 'quarter_finals', matchCount: 4 },
        { kind: 'semi_finals', matchCount: 2 },
        { kind: 'final', matchCount: 1 },
      ],
    });
    expect(logs.find('season.created')).toEqual([expect.objectContaining({ seasonId: season.id })]);
  });

  it('adds another season to a competition that Gpool holds', async () => {
    const first = await create();

    const second = await create({
      competitionId: first.competition.id,
      name: '2032',
      format: { teams: 24, thirdPlace: false },
    });

    expect(second.competition).toEqual(first.competition);
    expect(await count('competitions')).toBe(1);
  });

  it('answers 409 to a competition or a season that is there already, and leaves nothing behind', async () => {
    const first = await create();

    const competition = await keeper('POST', '/api/v1/seasons', {
      ...euro2028,
      competitionNames: { en: 'EUROPEAN championship', es: 'Otra' },
    });
    const season = await keeper('POST', '/api/v1/seasons', {
      competitionId: first.competition.id,
      name: '2028',
      format: { teams: 16, thirdPlace: false },
    });

    expectProblem(competition, { status: 409, code: 'competition.exists' });
    expectProblem(season, { status: 409, code: 'season.exists' });
    expect(await count('competitions')).toBe(1);
    expect(await count('seasons')).toBe(1);
    expect(await count('stages')).toBe(2);
  });

  it('answers 400 and names every invalid field', async () => {
    const response = await keeper('POST', '/api/v1/seasons', {
      competitionNames: { en: ' ', es: 'x'.repeat(81) },
      name: 'x'.repeat(21),
      format: { teams: 20, thirdPlace: 'no' },
      prize: 100,
    });

    const problem = expectProblem(response, { status: 400, code: 'request.invalid' });
    expect(pointersOf(problem).sort()).toEqual([
      '/competitionNames/en',
      '/competitionNames/es',
      '/format/teams',
      '/format/thirdPlace',
      '/name',
      '/prize',
    ]);
  });

  it('answers 400 to neither a known competition nor a new one, to both, and to one it does not hold', async () => {
    const { competitionNames, ...season } = euro2028;

    const neither = await keeper('POST', '/api/v1/seasons', season);
    const both = await keeper('POST', '/api/v1/seasons', {
      ...season,
      competitionNames,
      competitionId: missing,
    });
    const unknown = await keeper('POST', '/api/v1/seasons', { ...season, competitionId: missing });

    for (const response of [neither, both, unknown]) {
      const problem = expectProblem(response, { status: 400, code: 'request.invalid' });
      expect(pointersOf(problem)).toEqual(['/competitionId']);
    }
  });
});

describe('GET /api/v1/seasons', () => {
  it('lists the newest first, a page at a time', async () => {
    const first = await create();
    for (const name of ['2032', '2036']) {
      await create({
        ...euro2028,
        competitionNames: undefined,
        competitionId: first.competition.id,
        name,
      });
    }

    const page = (await keeper('GET', '/api/v1/seasons?limit=2')).json() as {
      items: Season[];
      nextCursor: string;
    };
    const rest = (
      await keeper('GET', `/api/v1/seasons?limit=2&cursor=${page.nextCursor}`)
    ).json() as { items: Season[]; nextCursor?: string };

    expect(page.items.map((season) => season.name)).toEqual(['2036', '2032']);
    expect(rest.items.map((season) => season.name)).toEqual(['2028']);
    expect(rest.nextCursor).toBeUndefined();
    expect(page.items[0]).toEqual({
      id: expect.any(String),
      name: '2036',
      competition: first.competition,
      teamCount: 24,
      knownTeams: 0,
      matchCount: 51,
      missingResults: 0,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
  });
});

describe('GET /api/v1/seasons/{seasonId}', () => {
  it('answers what the creation answered', async () => {
    const season = await create();

    const response = await keeper('GET', `/api/v1/seasons/${season.id}`);

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual(season);
  });

  it('answers 404 with the id it looked for', async () => {
    const problem = expectProblem(await keeper('GET', `/api/v1/seasons/${missing}`), {
      status: 404,
      code: 'season.not_found',
    });

    expect(problem.params).toEqual({ seasonId: missing });
  });

  it('holds a league too: one table without a name, and as many matchdays as it plays', async () => {
    const seasonId = await seasonsRepository(server.app.db).create(
      { competitionNames: { en: 'First Division', es: 'Primera División' }, name: '2028-29' },
      {
        teamCount: 20,
        stages: [
          {
            kind: 'table',
            groups: [{ name: null, teamCount: 20 }],
            rounds: Array.from({ length: 38 }, () => ({ kind: 'matchday', matchCount: 10 })),
          },
        ],
      }
    );

    const league = (await keeper('GET', `/api/v1/seasons/${seasonId}`)).json() as SeasonDetail;

    expect(league).toMatchObject({
      name: '2028-29',
      teamCount: 20,
      matchCount: 380,
      bracket: null,
    });
    expect(league.stages).toHaveLength(1);
    expect(league.stages[0]?.groups).toMatchObject([{ name: null, teamCount: 20 }]);
    expect(league.stages[0]?.rounds.map((round) => round.position)).toEqual(
      Array.from({ length: 38 }, (_, index) => index + 1)
    );
  });
});

describe('the bracket of a season', () => {
  it('names what its knockout matches lack, until they make one whole tree', async () => {
    const cup = await addCup(keeper);
    const planned = (
      kind: Parameters<typeof cup.round>[0],
      [number, homeOrigin, awayOrigin]: readonly [number | null, string | null, string | null],
      day: number
    ) => ({
      ...cup.planned(cup.round(kind), [null, null], `2028-07-${10 + day}T19:00:00Z`),
      number,
      homeOrigin,
      awayOrigin,
    });
    const bracket = async () => {
      const response = await keeper('GET', `/api/v1/seasons/${cup.season.id}`);
      return (response.json() as SeasonDetail).bracket?.flaws;
    };

    expect(cup.season.bracket?.flaws).toEqual(
      (['quarter_finals', 'semi_finals', 'third_place', 'final'] as const).map((kind) => ({
        code: 'matches_missing',
        roundId: cup.round(kind),
        match: null,
        origin: null,
      }))
    );

    const saved = await cup.save(
      planned('quarter_finals', [25, '1A', '2B'], 1),
      planned('quarter_finals', [26, '1C', '2D'], 2),
      planned('quarter_finals', [27, '1B', '2A'], 3),
      planned('quarter_finals', [28, '1D', '2C'], 4),
      planned('semi_finals', [29, 'W25', 'W27'], 5),
      planned('semi_finals', [null, 'W26', 'W20'], 6),
      planned('third_place', [31, 'L29', 'L30'], 7),
      planned('final', [32, 'W29', null], 8)
    );
    expect(await bracket()).toEqual([
      { code: 'number_missing', roundId: cup.round('semi_finals'), match: saved[5], origin: null },
      {
        code: 'origin_unknown',
        roundId: cup.round('semi_finals'),
        match: saved[5],
        origin: 'W20',
      },
      { code: 'origin_missing', roundId: cup.round('final'), match: saved[7], origin: null },
    ]);

    await keeper('PATCH', `/api/v1/matches/${saved[5]?.id}`, { number: 30, awayOrigin: 'W28' });
    await keeper('PATCH', `/api/v1/matches/${saved[7]?.id}`, { awayOrigin: 'W30' });
    expect(await bracket()).toEqual([]);
  });
});

describe('PATCH /api/v1/seasons/{seasonId}', () => {
  it('renames the season, and its competition for every season of it', async () => {
    const first = await create();
    const second = await create({
      competitionId: first.competition.id,
      name: '2032',
      format: { teams: 24, thirdPlace: false },
    });

    const response = await keeper('PATCH', `/api/v1/seasons/${second.id}`, {
      name: '2032 (qualifiers)',
      competitionNames: { en: 'Euro', es: 'Euro' },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      id: second.id,
      name: '2032 (qualifiers)',
      competition: { id: first.competition.id, names: { en: 'Euro', es: 'Euro' } },
    });
    expect((await keeper('GET', `/api/v1/seasons/${first.id}`)).json()).toMatchObject({
      name: '2028',
      competition: { names: { en: 'Euro', es: 'Euro' } },
    });
    expect(logs.find('season.renamed')).toEqual([expect.objectContaining({ seasonId: second.id })]);
  });

  it('changes only the name it is given', async () => {
    const season = await create();

    const response = await keeper('PATCH', `/api/v1/seasons/${season.id}`, {
      competitionNames: { en: 'Euro', es: 'Euro' },
    });

    expect(response.json()).toMatchObject({ name: '2028' });
  });

  it('answers 409 to a name that is taken, 400 to a change of nothing, and 404 to no season', async () => {
    const first = await create();
    const second = await create({
      ...euro2028,
      competitionNames: { en: 'World Cup', es: 'Mundial' },
    });
    const third = await create({
      competitionId: first.competition.id,
      name: '2032',
      format: { teams: 24, thirdPlace: false },
    });

    const competition = await keeper('PATCH', `/api/v1/seasons/${second.id}`, {
      competitionNames: euro,
    });
    const season = await keeper('PATCH', `/api/v1/seasons/${third.id}`, { name: '2028' });
    const nothing = await keeper('PATCH', `/api/v1/seasons/${first.id}`, {});
    const nowhere = await keeper('PATCH', `/api/v1/seasons/${missing}`, { name: '2028' });

    expectProblem(competition, { status: 409, code: 'competition.exists' });
    expectProblem(season, { status: 409, code: 'season.exists' });
    expectProblem(nothing, { status: 400, code: 'request.invalid' });
    expectProblem(nowhere, { status: 404, code: 'season.not_found' });
  });
});

describe('DELETE /api/v1/seasons/{seasonId}', () => {
  it('deletes the season with all of it, and the competition with its last season', async () => {
    const first = await create();
    const second = await create({
      competitionId: first.competition.id,
      name: '2032',
      format: { teams: 24, thirdPlace: false },
    });

    const one = await keeper('DELETE', `/api/v1/seasons/${second.id}`);
    expect(one.statusCode).toBe(204);
    expect(await count('competitions')).toBe(1);

    const other = await keeper('DELETE', `/api/v1/seasons/${first.id}`);
    expect(other.statusCode).toBe(204);
    for (const table of ['competitions', 'seasons', 'stages', 'rounds', 'groups'] as const) {
      expect(await count(table)).toBe(0);
    }
    expect(logs.find('season.deleted').map((line) => line.seasonId)).toEqual([second.id, first.id]);
  });

  it('answers 404 to a season that is gone', async () => {
    expectProblem(await keeper('DELETE', `/api/v1/seasons/${missing}`), {
      status: 404,
      code: 'season.not_found',
    });
  });
});
