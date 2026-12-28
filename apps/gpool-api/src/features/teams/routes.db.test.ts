import { expectProblem } from '@zigordev/test/app';
import { sql } from 'drizzle-orm';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { type Call, keeperEmail, useSignedInApp } from '../../../test/signed-in.ts';
import { seasonsRepository } from '../seasons/repository.ts';
import type { SeasonDetail } from '../seasons/schemas.ts';
import type { Team, TeamsReading } from './schemas.ts';

const { server, logs, nobody, signIn } = useSignedInApp();
const missing = '0190d4c2-0000-7000-8000-000000000000';
let keeper: Call;
let stranger: Call;
let season: SeasonDetail;

beforeAll(async () => {
  keeper = await signIn(keeperEmail);
  stranger = await signIn('ada@example.com');
});

async function createSeason(name: string): Promise<SeasonDetail> {
  const response = await keeper('POST', '/api/v1/seasons', {
    competitionNames: { en: name, es: name },
    name: '2028',
    format: { teams: 16, thirdPlace: false },
  });
  expect(response.statusCode).toBe(201);
  return response.json() as SeasonDetail;
}

beforeEach(async () => {
  season = await createSeason('Test Cup');
});

afterEach(async () => {
  await server.app.db.execute(sql`DELETE FROM seasons`);
  await server.app.db.execute(sql`DELETE FROM competitions`);
});

function groupOf(letter: string, of: SeasonDetail = season): string {
  const group = of.stages[0]?.groups.find(({ name }) => name === letter);
  if (group === undefined) {
    throw new Error(`the season has no group ${letter}`);
  }
  return group.id;
}

const spain = { en: 'Spain', es: 'España' };
const croatia = { en: 'Croatia', es: 'Croacia' };

async function add(...names: { en: string; es: string }[]): Promise<Team[]> {
  const response = await keeper('POST', `/api/v1/seasons/${season.id}/teams`, {
    teams: names.map((name) => ({ groupId: groupOf('A'), names: name })),
  });
  expect(response.statusCode).toBe(201);
  return (response.json() as { items: Team[] }).items;
}

async function read(of: SeasonDetail = season): Promise<SeasonDetail> {
  return (await keeper('GET', `/api/v1/seasons/${of.id}`)).json() as SeasonDetail;
}

describe('who reaches the teams', () => {
  it.each([
    ['POST', `/api/v1/seasons/${missing}/read-teams`],
    ['POST', `/api/v1/seasons/${missing}/teams`],
    ['PATCH', `/api/v1/teams/${missing}`],
    ['DELETE', `/api/v1/teams/${missing}`],
  ] as const)(
    '%s %s answers 401 to nobody, and 403 to anyone but the keeper',
    async (method, url) => {
      expectProblem(await nobody(method, url), { status: 401, code: 'auth.unauthenticated' });
      expectProblem(await stranger(method, url), { status: 403, code: 'auth.forbidden' });
    }
  );
});

describe('POST /api/v1/seasons/{seasonId}/read-teams', () => {
  it('answers the teams it understood and the lines it did not, and saves nothing', async () => {
    await add({ en: 'Italy', es: 'Italia' });

    const response = await keeper('POST', `/api/v1/seasons/${season.id}/read-teams`, {
      text: 'A: España, Italia\nB\nAthletic Club\nZ: Croatia',
    });

    expect(response.statusCode).toBe(200);
    expect(response.json() as TeamsReading).toEqual({
      teams: [
        { groupId: groupOf('A'), names: spain, country: true },
        {
          groupId: groupOf('B'),
          names: { en: 'Athletic Club', es: 'Athletic Club' },
          country: false,
        },
      ],
      problems: [
        { line: 1, text: 'Italia', code: 'team_twice' },
        { line: 4, text: 'Z', code: 'group_unknown' },
      ],
    });
    expect((await read()).teams).toHaveLength(1);
  });

  it('counts the teams that a group holds already', async () => {
    await add(spain, croatia, { en: 'Italy', es: 'Italia' });

    const response = await keeper('POST', `/api/v1/seasons/${season.id}/read-teams`, {
      text: 'A: Albania, Portugal',
    });

    expect(response.json()).toMatchObject({
      teams: [{ names: { en: 'Albania' } }],
      problems: [{ line: 1, text: 'Portugal', code: 'group_full' }],
    });
  });

  it('answers 400 to no text, and 404 to no season', async () => {
    const empty = await keeper('POST', `/api/v1/seasons/${season.id}/read-teams`, { text: '' });
    const nowhere = await keeper('POST', `/api/v1/seasons/${missing}/read-teams`, { text: 'A' });

    expectProblem(empty, { status: 400, code: 'request.invalid' });
    expectProblem(nowhere, { status: 404, code: 'season.not_found' });
  });
});

describe('POST /api/v1/seasons/{seasonId}/teams', () => {
  it('adds them all, and the season counts them', async () => {
    const response = await keeper('POST', `/api/v1/seasons/${season.id}/teams`, {
      teams: [
        { groupId: groupOf('A'), names: { en: ' Spain ', es: 'España' } },
        { groupId: groupOf('B'), names: croatia },
      ],
    });

    expect(response.statusCode).toBe(201);
    expect(response.headers.location).toBe(`/api/v1/seasons/${season.id}`);
    const { items } = response.json() as { items: Team[] };
    expect(items).toEqual([
      { id: expect.any(String), groupId: groupOf('A'), names: spain },
      { id: expect.any(String), groupId: groupOf('B'), names: croatia },
    ]);
    expect(await read()).toMatchObject({ knownTeams: 2, teams: items });
    expect(logs.find('teams.added').at(-1)).toMatchObject({ seasonId: season.id, count: 2 });
  });

  it('answers 409 when one of them is there already, and adds none', async () => {
    await add(spain);

    const response = await keeper('POST', `/api/v1/seasons/${season.id}/teams`, {
      teams: [
        { groupId: groupOf('A'), names: croatia },
        { groupId: groupOf('B'), names: { en: 'SPAIN', es: 'España' } },
      ],
    });

    expectProblem(response, { status: 409, code: 'team.exists' });
    expect((await read()).teams).toHaveLength(1);
  });

  it('answers 400 to a group of another season, and to no group while the season has them', async () => {
    const other = await createSeason('Other Cup');

    const response = await keeper('POST', `/api/v1/seasons/${season.id}/teams`, {
      teams: [
        { groupId: groupOf('A'), names: spain },
        { groupId: groupOf('A', other), names: croatia },
        { groupId: null, names: { en: 'Italy', es: 'Italia' } },
      ],
    });

    const problem = expectProblem(response, { status: 400, code: 'request.invalid' });
    expect(problem.params.errors).toMatchObject([
      { pointer: '/teams/1/groupId', code: 'unknown_group' },
      { pointer: '/teams/2/groupId', code: 'unknown_group' },
    ]);
    expect((await read()).teams).toEqual([]);
  });

  it('answers 404 to no season', async () => {
    expectProblem(
      await keeper('POST', `/api/v1/seasons/${missing}/teams`, {
        teams: [{ groupId: null, names: spain }],
      }),
      { status: 404, code: 'season.not_found' }
    );
  });

  it('takes teams without a group in a cup that is a knockout from its first round', async () => {
    const seasonId = await seasonsRepository(server.app.db).create(
      { competitionNames: { en: 'Knockout Cup', es: 'Copa' }, name: '2028' },
      {
        teamCount: 4,
        stages: [
          { kind: 'knockout', groups: [], rounds: [{ kind: 'semi_finals', matchCount: 2 }] },
        ],
      }
    );

    const response = await keeper('POST', `/api/v1/seasons/${seasonId}/teams`, {
      teams: [{ groupId: null, names: spain }],
    });

    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({ items: [{ groupId: null, names: spain }] });
  });
});

describe('PATCH /api/v1/teams/{teamId}', () => {
  it('renames the team, and moves it to another group', async () => {
    const [team] = await add(spain);

    const renamed = await keeper('PATCH', `/api/v1/teams/${team?.id}`, {
      names: { en: 'Spain U21', es: 'España sub-21' },
    });
    const moved = await keeper('PATCH', `/api/v1/teams/${team?.id}`, { groupId: groupOf('B') });

    expect(renamed.statusCode).toBe(200);
    expect(renamed.json()).toEqual({
      id: team?.id,
      groupId: groupOf('A'),
      names: { en: 'Spain U21', es: 'España sub-21' },
    });
    expect(moved.json()).toMatchObject({
      groupId: groupOf('B'),
      names: { en: 'Spain U21', es: 'España sub-21' },
    });
    expect(logs.find('team.updated').at(-1)).toMatchObject({ teamId: team?.id });
  });

  it('moves a team into a full group, so that two teams can change places', async () => {
    const [team] = await add(spain);
    const names = ['Croatia', 'Italy', 'Albania', 'Denmark'].map((name) => ({
      en: name,
      es: name,
    }));
    await keeper('POST', `/api/v1/seasons/${season.id}/teams`, {
      teams: names.map((name) => ({ groupId: groupOf('B'), names: name })),
    });

    const moved = await keeper('PATCH', `/api/v1/teams/${team?.id}`, { groupId: groupOf('B') });

    expect(moved.statusCode).toBe(200);
    expect((await read()).teams.filter(({ groupId }) => groupId === groupOf('B'))).toHaveLength(5);
  });

  it('answers 409 to a name that is taken, 400 to a wrong group or no change, and 404 to no team', async () => {
    const other = await createSeason('Other Cup');
    const [team] = await add(spain, croatia);
    const url = `/api/v1/teams/${team?.id}`;

    const taken = await keeper('PATCH', url, { names: croatia });
    const elsewhere = await keeper('PATCH', url, { groupId: groupOf('A', other) });
    const nothing = await keeper('PATCH', url, {});
    const nobodys = await keeper('PATCH', `/api/v1/teams/${missing}`, { names: croatia });

    expectProblem(taken, { status: 409, code: 'team.exists' });
    expect(
      expectProblem(elsewhere, { status: 400, code: 'request.invalid' }).params.errors
    ).toMatchObject([{ pointer: '/groupId', code: 'unknown_group' }]);
    expectProblem(nothing, { status: 400, code: 'request.invalid' });
    expectProblem(nobodys, { status: 404, code: 'team.not_found' });
  });
});

describe('DELETE /api/v1/teams/{teamId}', () => {
  it('removes the team, and answers 404 the second time', async () => {
    const [team] = await add(spain, croatia);

    const first = await keeper('DELETE', `/api/v1/teams/${team?.id}`);
    const second = await keeper('DELETE', `/api/v1/teams/${team?.id}`);

    expect(first.statusCode).toBe(204);
    expectProblem(second, { status: 404, code: 'team.not_found' });
    expect((await read()).teams.map((left) => left.names.en)).toEqual(['Croatia']);
    expect(logs.find('team.removed').at(-1)).toMatchObject({ teamId: team?.id });
  });
});
