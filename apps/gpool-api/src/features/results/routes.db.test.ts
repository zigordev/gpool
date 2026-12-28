import { expectProblem } from '@zigordev/test/app';
import { sql } from 'drizzle-orm';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  addCup,
  type Cup,
  type CupTeam,
  clearMatchData,
  hoursAgo,
  whileSeasonChanges,
} from '../../../test/cup.ts';
import { type Call, keeperEmail, useSignedInApp } from '../../../test/signed-in.ts';
import { results } from '../../db/schema.ts';
import type { MatchDetail } from '../matches/schemas.ts';
import type { Player } from '../players/schemas.ts';
import type { RoundKind } from '../seasons/formats.ts';
import type { Result } from './schemas.ts';

const { server, logs, nobody, signIn } = useSignedInApp();
const missing = '0190d4c2-0000-7000-8000-000000000000';
let keeper: Call;
let stranger: Call;
let cup: Cup;

beforeAll(async () => {
  keeper = await signIn(keeperEmail);
  stranger = await signIn('ada@example.com');
});

beforeEach(async () => {
  cup = await addCup(keeper);
});

afterEach(async () => {
  await clearMatchData(server.app);
});

function score(text: string | null): Result['shootOut'] {
  const [home, away] = (text ?? '').split('-').map(Number);
  return text === null ? null : { home: home ?? 0, away: away ?? 0 };
}

function result(ninety: string, extra: string | null = null, kicks: string | null = null): Result {
  return {
    afterNinetyMinutes: score(ninety) as Result['afterNinetyMinutes'],
    afterExtraTime: score(extra),
    shootOut: score(kicks),
    bestPlayerId: null,
  };
}

async function addMatch(
  kind: RoundKind,
  teams: readonly [CupTeam | null, CupTeam | null] = ['Spain', 'Croatia'],
  kickOff = hoursAgo(3)
): Promise<string> {
  const [match] = await cup.save(cup.planned(cup.round(kind), teams, kickOff));
  return `/api/v1/matches/${match?.id}`;
}

async function addPlayer(team: CupTeam, name: string): Promise<Player> {
  const response = await keeper('POST', `/api/v1/teams/${cup.team(team).id}/players`, {
    players: [{ name, position: 'forward', shirtNumber: null }],
  });
  const [player] = (response.json() as { items: Player[] }).items;
  return player as Player;
}

describe('who reaches the results', () => {
  it.each(['PUT', 'DELETE'] as const)(
    '%s answers 401 to nobody, and 403 to anyone but the keeper',
    async (method) => {
      const url = `/api/v1/matches/${missing}/result`;

      expectProblem(await nobody(method, url), { status: 401, code: 'auth.unauthenticated' });
      expectProblem(await stranger(method, url), { status: 403, code: 'auth.forbidden' });
    }
  );
});

describe('PUT /api/v1/matches/{matchId}/result', () => {
  it('saves the result with the best player, and a second one takes its place', async () => {
    const url = await addMatch('matchday');
    const striker = await addPlayer('Spain', 'Álvaro Morata');
    const first = { ...result('3-0'), bestPlayerId: striker.id };

    const saved = await keeper('PUT', `${url}/result`, first);
    const corrected = await keeper('PUT', `${url}/result`, result('3-1'));

    expect(saved.statusCode).toBe(200);
    expect(saved.json()).toEqual(first);
    expect(corrected.json()).toEqual(result('3-1'));
    expect(((await keeper('GET', url)).json() as MatchDetail).result).toEqual(result('3-1'));
    expect(logs.find('result.saved')).toHaveLength(2);
  });

  it.each([
    ['after 90 minutes', result('2-1')],
    ['after extra time', result('1-1', '2-1')],
    ['on penalties', result('1-1', '2-2', '4-5')],
    ['on penalties without extra time', result('0-0', null, '4-2')],
  ])('saves how a knockout match ended: %s', async (_, ended) => {
    const url = await addMatch('final', ['Spain', 'Germany']);

    const saved = await keeper('PUT', `${url}/result`, ended);

    expect(saved.statusCode).toBe(200);
    expect(((await keeper('GET', url)).json() as MatchDetail).result).toEqual(ended);
  });

  it.each([
    [
      'extra time in a group match',
      'matchday',
      result('1-1', '2-1'),
      ['/afterExtraTime not_played'],
    ],
    [
      'penalties in a group match',
      'matchday',
      result('1-1', null, '4-2'),
      ['/shootOut not_played'],
    ],
    ['a knockout match without a winner', 'final', result('1-1'), ['/shootOut winner_missing']],
    ['the same after extra time', 'final', result('1-1', '2-2'), ['/shootOut winner_missing']],
    [
      'penalties without a winner',
      'final',
      result('1-1', null, '4-4'),
      ['/shootOut winner_missing'],
    ],
    ['extra time after a win', 'final', result('2-1', '3-1'), ['/afterExtraTime no_draw']],
    ['penalties after a win', 'final', result('1-1', '2-1', '4-2'), ['/shootOut no_draw']],
    ['fewer goals than before', 'final', result('2-2', '1-3'), ['/afterExtraTime fewer_goals']],
  ] as const)('answers 400 to %s', async (_, kind, wrong, flaws) => {
    const url = await addMatch(kind);

    const problem = expectProblem(await keeper('PUT', `${url}/result`, wrong), {
      status: 400,
      code: 'request.invalid',
    });

    const errors = problem.params.errors as { pointer: string; code: string }[];
    expect(errors.map(({ pointer, code }) => `${pointer} ${code}`)).toEqual(flaws);
  });

  it('answers 400 to a best player of another team, and to one that does not exist', async () => {
    const url = await addMatch('matchday');
    const german = await addPlayer('Germany', 'Florian Wirtz');

    for (const bestPlayerId of [german.id, missing]) {
      const problem = expectProblem(
        await keeper('PUT', `${url}/result`, { ...result('3-0'), bestPlayerId }),
        { status: 400, code: 'request.invalid' }
      );
      expect(problem.params.errors).toMatchObject([
        { pointer: '/bestPlayerId', code: 'unknown_player' },
      ]);
    }
  });

  it('answers 409 before the kick-off and while a team is not known, and 404 to no match', async () => {
    const early = await addMatch('final', ['Spain', 'Germany'], hoursAgo(-1));
    const open = await addMatch('semi_finals', ['Spain', null]);

    expectProblem(await keeper('PUT', `${early}/result`, result('1-0')), {
      status: 409,
      code: 'match.not_started',
    });
    expectProblem(await keeper('PUT', `${open}/result`, result('1-0')), {
      status: 409,
      code: 'match.teams_unknown',
    });
    expectProblem(await keeper('PUT', `/api/v1/matches/${missing}/result`, result('1-0')), {
      status: 404,
      code: 'match.not_found',
    });
  });

  it('waits for a change of the season, and then checks the match as it is by then', async () => {
    const url = await addMatch('matchday');

    const response = await whileSeasonChanges(server.app, cup.season.id, {
      call: () => keeper('PUT', `${url}/result`, result('2-1')),
      change: (tx) => tx.execute(sql`UPDATE matches SET kick_off = now() + interval '1 hour'`),
    });

    expectProblem(response, { status: 409, code: 'match.not_started' });
    expect((await keeper('GET', url)).json()).toMatchObject({ result: null });
  });

  it('answers 400 naming every goal that is no number of goals', async () => {
    const url = await addMatch('matchday');

    const problem = expectProblem(
      await keeper('PUT', `${url}/result`, {
        ...result('0-0'),
        afterNinetyMinutes: { home: -1, away: 1.5 },
      }),
      { status: 400, code: 'request.invalid' }
    );

    expect((problem.params.errors as { pointer: string }[]).map(({ pointer }) => pointer)).toEqual([
      '/afterNinetyMinutes/home',
      '/afterNinetyMinutes/away',
    ]);
  });
});

describe('DELETE /api/v1/matches/{matchId}/result', () => {
  it('removes the result, and answers 404 the second time', async () => {
    const url = await addMatch('matchday');
    await keeper('PUT', `${url}/result`, result('3-0'));

    expect((await keeper('DELETE', `${url}/result`)).statusCode).toBe(204);
    expectProblem(await keeper('DELETE', `${url}/result`), {
      status: 404,
      code: 'result.not_found',
    });
    expect(((await keeper('GET', url)).json() as MatchDetail).result).toBe(null);
    expect(logs.find('result.removed')).toHaveLength(1);
  });
});

describe('the best player of a match', () => {
  it('stays in the squad until the result names another one', async () => {
    const url = await addMatch('matchday');
    const striker = await addPlayer('Spain', 'Álvaro Morata');
    await keeper('PUT', `${url}/result`, { ...result('3-0'), bestPlayerId: striker.id });

    expectProblem(await keeper('DELETE', `/api/v1/players/${striker.id}`), {
      status: 409,
      code: 'player.in_results',
    });
    await keeper('PUT', `${url}/result`, result('3-0'));
    expect((await keeper('DELETE', `/api/v1/players/${striker.id}`)).statusCode).toBe(204);
  });

  it('stays in the squad, also when they should go while the result is saved', async () => {
    const [match] = await cup.save(
      cup.planned(cup.round('matchday'), ['Spain', 'Croatia'], hoursAgo(3))
    );
    const striker = await addPlayer('Spain', 'Álvaro Morata');

    const response = await whileSeasonChanges(server.app, cup.season.id, {
      call: () => keeper('DELETE', `/api/v1/players/${striker.id}`),
      change: (tx) =>
        tx.insert(results).values({
          matchId: match?.id as string,
          homeGoals: 1,
          awayGoals: 0,
          bestPlayerId: striker.id,
        }),
    });

    expectProblem(response, { status: 409, code: 'player.in_results' });
  });
});
