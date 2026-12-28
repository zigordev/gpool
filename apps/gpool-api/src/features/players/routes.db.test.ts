import { expectProblem } from '@zigordev/test/app';
import { sql } from 'drizzle-orm';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { type Call, keeperEmail, useSignedInApp } from '../../../test/signed-in.ts';
import type { SeasonDetail } from '../seasons/schemas.ts';
import type { Team, TeamDetail } from '../teams/schemas.ts';
import type { NewPlayer, Player, PlayersReading } from './schemas.ts';

const { server, logs, nobody, signIn } = useSignedInApp();
const missing = '0190d4c2-0000-7000-8000-000000000000';
let keeper: Call;
let stranger: Call;
let season: SeasonDetail;
let spain: Team;
let italy: Team;

beforeAll(async () => {
  keeper = await signIn(keeperEmail);
  stranger = await signIn('ada@example.com');
});

beforeEach(async () => {
  const created = await keeper('POST', '/api/v1/seasons', {
    competitionNames: { en: 'Test Cup', es: 'Copa de prueba' },
    name: '2028',
    format: { teams: 16, thirdPlace: false },
  });
  season = created.json() as SeasonDetail;
  const groupId = season.stages[0]?.groups[0]?.id;
  const added = await keeper('POST', `/api/v1/seasons/${season.id}/teams`, {
    teams: [
      { groupId, names: { en: 'Spain', es: 'España' } },
      { groupId, names: { en: 'Italy', es: 'Italia' } },
    ],
  });
  [spain, italy] = (added.json() as { items: [Team, Team] }).items;
});

afterEach(async () => {
  await server.app.db.execute(sql`DELETE FROM seasons`);
  await server.app.db.execute(sql`DELETE FROM competitions`);
});

const simon: NewPlayer = { name: 'Unai Simón', position: 'goalkeeper', shirtNumber: 23 };
const cubarsi: NewPlayer = { name: 'Pau Cubarsí', position: 'defender', shirtNumber: null };
const pedri: NewPlayer = { name: 'Pedri', position: 'midfielder', shirtNumber: 20 };

async function add(...players: NewPlayer[]): Promise<Player[]> {
  const response = await keeper('POST', `/api/v1/teams/${spain.id}/players`, { players });
  expect(response.statusCode).toBe(201);
  return (response.json() as { items: Player[] }).items;
}

async function squad(team: Team = spain): Promise<Player[]> {
  const response = await keeper('GET', `/api/v1/teams/${team.id}`);
  expect(response.statusCode).toBe(200);
  return (response.json() as TeamDetail).players;
}

async function playerRows(): Promise<unknown> {
  const result = await server.app.db.execute(sql`SELECT count(*)::int AS rows FROM players`);
  return result.rows[0]?.rows;
}

describe('who reaches the players', () => {
  it.each([
    ['GET', `/api/v1/teams/${missing}`],
    ['POST', `/api/v1/teams/${missing}/read-players`],
    ['POST', `/api/v1/teams/${missing}/players`],
    ['PATCH', `/api/v1/players/${missing}`],
    ['DELETE', `/api/v1/players/${missing}`],
  ] as const)(
    '%s %s answers 401 to nobody, and 403 to anyone but the keeper',
    async (method, url) => {
      expectProblem(await nobody(method, url), { status: 401, code: 'auth.unauthenticated' });
      expectProblem(await stranger(method, url), { status: 403, code: 'auth.forbidden' });
    }
  );
});

describe('GET /api/v1/teams/{teamId}', () => {
  it('answers the team with its squad: by shirt number, and then who has none', async () => {
    const [goalkeeper, defender, midfielder] = await add(simon, cubarsi, pedri);

    const response = await keeper('GET', `/api/v1/teams/${spain.id}`);

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      ...spain,
      seasonId: season.id,
      players: [midfielder, goalkeeper, defender],
    });
    expect(await squad(italy)).toEqual([]);
  });

  it('answers 400 to an id that is none, and 404 to no team', async () => {
    expectProblem(await keeper('GET', '/api/v1/teams/spain'), {
      status: 400,
      code: 'request.invalid',
    });
    expectProblem(await keeper('GET', `/api/v1/teams/${missing}`), {
      status: 404,
      code: 'team.not_found',
    });
  });
});

describe('POST /api/v1/teams/{teamId}/read-players', () => {
  it('answers the players it understood and the lines it did not, and saves nothing', async () => {
    await add(simon);

    const response = await keeper('POST', `/api/v1/teams/${spain.id}/read-players`, {
      text: 'Goalkeepers: Unai Simon, David Raya\n20 MF Pedri\nReserves:\nGavi',
    });

    expect(response.statusCode).toBe(200);
    expect(response.json() as PlayersReading).toEqual({
      players: [{ name: 'David Raya', position: 'goalkeeper', shirtNumber: null }, pedri],
      problems: [
        { line: 1, text: 'Unai Simon', code: 'player_twice' },
        { line: 3, text: 'Reserves', code: 'position_unknown' },
      ],
    });
    expect(await squad()).toHaveLength(1);
  });

  it('answers 400 to no text, and 404 to no team', async () => {
    const empty = await keeper('POST', `/api/v1/teams/${spain.id}/read-players`, { text: '' });
    const nowhere = await keeper('POST', `/api/v1/teams/${missing}/read-players`, { text: 'GK' });

    expectProblem(empty, { status: 400, code: 'request.invalid' });
    expectProblem(nowhere, { status: 404, code: 'team.not_found' });
  });
});

describe('POST /api/v1/teams/{teamId}/players', () => {
  it('adds them all, and the season counts them for each team', async () => {
    const response = await keeper('POST', `/api/v1/teams/${spain.id}/players`, {
      players: [{ ...simon, name: ' Unai Simón ' }, cubarsi],
    });

    expect(response.statusCode).toBe(201);
    expect(response.headers.location).toBe(`/api/v1/teams/${spain.id}`);
    const { items } = response.json() as { items: Player[] };
    expect(items).toEqual([
      { id: expect.any(String), ...simon },
      { id: expect.any(String), ...cubarsi },
    ]);
    expect(await squad()).toEqual(items);
    expect((await keeper('GET', `/api/v1/seasons/${season.id}`)).json()).toMatchObject({
      teams: [
        { ...spain, playerCount: 2 },
        { ...italy, playerCount: 0 },
      ],
    });
    expect(logs.find('players.added').at(-1)).toMatchObject({ teamId: spain.id, count: 2 });
  });

  it('takes the same player and the same number in another team', async () => {
    await add(simon);

    const response = await keeper('POST', `/api/v1/teams/${italy.id}/players`, {
      players: [simon],
    });

    expect(response.statusCode).toBe(201);
  });

  it('answers 409 when a name or a number is taken, and adds none', async () => {
    await add(simon);

    const named = await keeper('POST', `/api/v1/teams/${spain.id}/players`, {
      players: [pedri, { ...simon, name: 'UNAI Simón', shirtNumber: 1 }],
    });
    const worn = await keeper('POST', `/api/v1/teams/${spain.id}/players`, {
      players: [pedri, { ...cubarsi, shirtNumber: 23 }],
    });

    expectProblem(named, { status: 409, code: 'player.exists' });
    expectProblem(worn, { status: 409, code: 'player.number_taken' });
    expect((await squad()).map(({ name }) => name)).toEqual(['Unai Simón']);
  });

  it('answers 400 naming every invalid field, and 404 to no team', async () => {
    const invalid = await keeper('POST', `/api/v1/teams/${spain.id}/players`, {
      players: [
        { ...simon, name: '  ' },
        { ...cubarsi, position: 'coach' },
        { ...pedri, shirtNumber: 100 },
        { name: 'Gavi', position: 'midfielder' },
      ],
    });
    const nowhere = await keeper('POST', `/api/v1/teams/${missing}/players`, { players: [simon] });

    const problem = expectProblem(invalid, { status: 400, code: 'request.invalid' });
    expect((problem.params.errors as { pointer: string }[]).map(({ pointer }) => pointer)).toEqual([
      '/players/0/name',
      '/players/1/position',
      '/players/2/shirtNumber',
      '/players/3/shirtNumber',
    ]);
    expectProblem(nowhere, { status: 404, code: 'team.not_found' });
  });
});

describe('PATCH /api/v1/players/{playerId}', () => {
  it('changes the name, the position and the number, each on its own', async () => {
    const [player] = await add(simon);
    const url = `/api/v1/players/${player?.id}`;

    const renamed = await keeper('PATCH', url, { name: ' Unai Simón Mendibil ' });
    const moved = await keeper('PATCH', url, { position: 'forward' });
    const without = await keeper('PATCH', url, { shirtNumber: null });

    expect(renamed.statusCode).toBe(200);
    expect(renamed.json()).toEqual({ ...player, name: 'Unai Simón Mendibil' });
    expect(moved.json()).toEqual({
      ...player,
      name: 'Unai Simón Mendibil',
      position: 'forward',
    });
    expect(without.json()).toMatchObject({ position: 'forward', shirtNumber: null });
    expect(await squad()).toEqual([without.json()]);
    expect(logs.find('player.updated').at(-1)).toMatchObject({ playerId: player?.id });
  });

  it('answers 409 to a name or a number that is taken, 400 to no change, and 404 to no player', async () => {
    const [player] = await add(simon, pedri);
    const url = `/api/v1/players/${player?.id}`;

    expectProblem(await keeper('PATCH', url, { name: 'pedri' }), {
      status: 409,
      code: 'player.exists',
    });
    expectProblem(await keeper('PATCH', url, { shirtNumber: 20 }), {
      status: 409,
      code: 'player.number_taken',
    });
    expectProblem(await keeper('PATCH', url, {}), { status: 400, code: 'request.invalid' });
    expectProblem(await keeper('PATCH', `/api/v1/players/${missing}`, { shirtNumber: 1 }), {
      status: 404,
      code: 'player.not_found',
    });
  });
});

describe('DELETE /api/v1/players/{playerId}', () => {
  it('removes the player, and answers 404 the second time', async () => {
    const [player] = await add(simon, pedri);

    const first = await keeper('DELETE', `/api/v1/players/${player?.id}`);
    const second = await keeper('DELETE', `/api/v1/players/${player?.id}`);

    expect(first.statusCode).toBe(204);
    expectProblem(second, { status: 404, code: 'player.not_found' });
    expect((await squad()).map(({ name }) => name)).toEqual(['Pedri']);
    expect(logs.find('player.removed').at(-1)).toMatchObject({ playerId: player?.id });
  });
});

describe('a team that goes', () => {
  it('takes its squad with it, and leaves the others', async () => {
    await add(simon, pedri);
    await keeper('POST', `/api/v1/teams/${italy.id}/players`, { players: [cubarsi] });

    await keeper('DELETE', `/api/v1/teams/${spain.id}`);
    expect(await playerRows()).toBe(1);

    await keeper('DELETE', `/api/v1/seasons/${season.id}`);
    expect(await playerRows()).toBe(0);
  });
});
