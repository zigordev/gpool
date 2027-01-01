import { expectProblem } from '@zigordev/test/app';
import { sql } from 'drizzle-orm';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  addCup,
  addMatch,
  addPlayedMatch,
  type Cup,
  clearMatchData,
  hoursAgo,
  type NewMatch,
  whileSeasonChanges,
} from '../../../test/cup.ts';
import { type Call, keeperEmail, useSignedInApp } from '../../../test/signed-in.ts';
import { matches } from '../../db/schema.ts';
import type { Season, SeasonDetail } from '../seasons/schemas.ts';
import type { Match, MatchDetail, MatchesReading, RoundDetail } from './schemas.ts';

const { server, logs, nobody, signIn } = useSignedInApp();
const missing = '0190d4c2-0000-7000-8000-000000000000';
const goalless = {
  afterNinetyMinutes: { home: 0, away: 0 },
  afterExtraTime: null,
  shootOut: null,
  bestPlayerId: null,
};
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

async function save(matches: unknown, seasonId = cup.season.id) {
  return keeper('POST', `/api/v1/seasons/${seasonId}/save-matches`, { matches });
}

async function roundOf(roundId: string): Promise<RoundDetail> {
  return (await keeper('GET', `/api/v1/rounds/${roundId}`)).json() as RoundDetail;
}

function opener() {
  return {
    roundId: cup.round('matchday'),
    homeTeamId: cup.team('Spain').id,
    awayTeamId: cup.team('Croatia').id,
    kickOff: new Date(),
  };
}

async function matchRows(): Promise<unknown> {
  const result = await server.app.db.execute(sql`SELECT count(*)::int AS rows FROM matches`);
  return result.rows[0]?.rows;
}

function teamsOf({ homeTeam, awayTeam }: Match): string {
  return `${homeTeam?.names.en ?? '?'} - ${awayTeam?.names.en ?? '?'}`;
}

function flawsIn(problem: { readonly params: Readonly<Record<string, unknown>> }): string[] {
  const errors = problem.params.errors as { pointer: string; code: string }[];
  return errors.map(({ pointer, code }) => `${pointer} ${code}`);
}

describe('who reaches the matches', () => {
  it.each([
    ['POST', `/api/v1/seasons/${missing}/read-matches`],
    ['POST', `/api/v1/seasons/${missing}/save-matches`],
    ['GET', `/api/v1/rounds/${missing}`],
    ['GET', `/api/v1/matches/${missing}`],
    ['PATCH', `/api/v1/matches/${missing}`],
    ['DELETE', `/api/v1/matches/${missing}`],
  ] as const)(
    '%s %s answers 401 to nobody, and 403 to anyone but the keeper',
    async (method, url) => {
      expectProblem(await nobody(method, url), { status: 401, code: 'auth.unauthenticated' });
      expectProblem(await stranger(method, url), { status: 403, code: 'auth.forbidden' });
    }
  );
});

describe('POST /api/v1/seasons/{seasonId}/read-matches', () => {
  it('answers what is new, what stays and the lines it did not understand, and saves nothing', async () => {
    const matchday = cup.round('matchday');
    const [opening] = await cup.save(
      cup.planned(matchday, ['Spain', 'Croatia'], '2028-06-14T19:00:00Z'),
      cup.planned(matchday, ['Italy', 'Albania'], '2028-06-15T19:00:00Z')
    );

    const response = await keeper('POST', `/api/v1/seasons/${cup.season.id}/read-matches`, {
      text: [
        '14 June 18:00 Spain - Croatia',
        '15 June 21:00 Italy - Albania',
        '16 June 21:00 Germany - Scotland',
        '17 June 21:00 Hungary - Atlantis',
        'Final',
        '9 July 20:00 (UTC+1) 1A - 1B',
      ].join('\n'),
      timeZone: 'Europe/Madrid',
    });

    expect(response.statusCode).toBe(200);
    expect(response.json() as MatchesReading).toEqual({
      matches: [
        {
          ...cup.planned(matchday, ['Spain', 'Croatia'], '2028-06-14T16:00:00.000Z'),
          matchId: opening?.id,
        },
        cup.planned(matchday, ['Germany', 'Scotland'], '2028-06-16T19:00:00.000Z'),
        {
          ...cup.planned(cup.round('final'), [null, null], '2028-07-09T19:00:00.000Z'),
          homeOrigin: '1A',
          awayOrigin: '1B',
        },
      ],
      unchanged: 1,
      timeZoneUsed: true,
      problems: [{ line: 4, text: 'Atlantis', code: 'team_unknown' }],
    });
    expect(await matchRows()).toBe(2);
  });

  it('answers 400 to no text and to no time zone, and 404 to no season', async () => {
    const wrong = await keeper('POST', `/api/v1/seasons/${cup.season.id}/read-matches`, {
      text: '',
      timeZone: 'Mars/Olympus',
    });
    const nowhere = await keeper('POST', `/api/v1/seasons/${missing}/read-matches`, {
      text: '14 June 21:00 Spain - Croatia',
      timeZone: '-03:00',
    });

    const problem = expectProblem(wrong, { status: 400, code: 'request.invalid' });
    expect(flawsIn(problem).map((flaw) => flaw.split(' ')[0])).toEqual(['/text', '/timeZone']);
    expectProblem(nowhere, { status: 404, code: 'season.not_found' });
  });
});

describe('POST /api/v1/seasons/{seasonId}/save-matches', () => {
  it('adds them all, and the round and the season show them', async () => {
    const matchday = cup.round('matchday');
    const response = await save([
      cup.planned(matchday, ['Germany', 'Scotland'], '2028-06-15T21:00:00+02:00'),
      cup.planned(matchday, ['Spain', 'Croatia'], '2028-06-14T19:00:00Z'),
      cup.planned(cup.round('final'), [null, null], '2028-07-09T19:00:00Z'),
    ]);

    expect(response.statusCode).toBe(200);
    const { items } = response.json() as { items: Match[] };
    expect(items.map(teamsOf)).toEqual(['Spain - Croatia', 'Germany - Scotland', '? - ?']);
    expect(items[1]).toEqual({
      id: expect.any(String),
      roundId: matchday,
      number: null,
      kickOff: '2028-06-15T19:00:00.000Z',
      homeTeam: cup.team('Germany'),
      awayTeam: cup.team('Scotland'),
      homeOrigin: null,
      awayOrigin: null,
      result: null,
      resultMissing: false,
    });
    expect(await roundOf(matchday)).toEqual({
      id: matchday,
      kind: 'matchday',
      position: 1,
      stage: 'table',
      matchCount: 8,
      seasonId: cup.season.id,
      matches: items.slice(0, 2),
    });
    const season = (await keeper('GET', `/api/v1/seasons/${cup.season.id}`)).json() as SeasonDetail;
    expect(season.stages.map(({ rounds }) => rounds.map((round) => round.knownMatches))).toEqual([
      [2, 0, 0],
      [0, 0, 0, 1],
    ]);
    expect(logs.find('matches.saved').at(-1)).toMatchObject({ seasonId: cup.season.id, count: 3 });
  });

  it('changes matches it has while it adds others, even when two of them change places', async () => {
    const semiFinals = cup.round('semi_finals');
    const [first, second] = await cup.save(
      cup.planned(semiFinals, ['Spain', 'Germany'], '2028-07-05T19:00:00Z'),
      cup.planned(semiFinals, ['Italy', 'Scotland'], '2028-07-06T19:00:00Z')
    );

    const response = await save([
      {
        ...cup.planned(semiFinals, ['Italy', 'Scotland'], '2028-07-05T20:00:00Z'),
        matchId: first?.id,
      },
      {
        ...cup.planned(semiFinals, ['Spain', 'Germany'], '2028-07-06T20:00:00Z'),
        matchId: second?.id,
      },
      cup.planned(cup.round('final'), ['Spain', null], '2028-07-09T19:00:00Z'),
    ]);

    expect(response.statusCode).toBe(200);
    expect((await roundOf(semiFinals)).matches).toMatchObject([
      { id: first?.id, kickOff: '2028-07-05T20:00:00.000Z', homeTeam: cup.team('Italy') },
      { id: second?.id, kickOff: '2028-07-06T20:00:00.000Z', homeTeam: cup.team('Spain') },
    ]);
    expect(await matchRows()).toBe(3);
  });

  it('keeps the number of a knockout match and where its teams come from', async () => {
    const planned = cup.planned(cup.round('quarter_finals'), [null, null], '2028-06-30T19:00:00Z');
    const { number, homeOrigin, awayOrigin, ...bare } = planned;

    const [match] = await cup.save({
      ...planned,
      number: 25,
      homeOrigin: '1A',
      awayOrigin: '3DCBC',
    });
    const [again] = await cup.save({ ...bare, matchId: match?.id } as NewMatch);
    const [emptied] = await cup.save({ ...planned, matchId: match?.id ?? null, number: 26 });

    expect(match).toMatchObject({ number: 25, homeOrigin: '1A', awayOrigin: '3BCD' });
    expect(again).toEqual(match);
    expect(emptied).toMatchObject({ number: 26, homeOrigin: null, awayOrigin: null });
  });

  it('answers 409 to a match that breaks a rule of its round, and saves none', async () => {
    const kickOff = '2028-06-20T19:00:00Z';
    const [first, second, final] = [
      cup.round('matchday', 1),
      cup.round('matchday', 2),
      cup.round('final'),
    ];
    await cup.save(cup.planned(first, ['Spain', 'Croatia'], '2028-06-14T19:00:00Z'));

    const answers = {
      'match.team_busy': cup.planned(first, ['Italy', 'Spain'], kickOff),
      'match.teams_met': cup.planned(second, ['Croatia', 'Spain'], kickOff),
      'match.groups_differ': cup.planned(second, ['Spain', 'Germany'], kickOff),
      'match.team_missing': cup.planned(second, ['Spain', null], kickOff),
    };
    for (const [code, match] of Object.entries(answers)) {
      const fine = cup.planned(final, [null, null], '2028-07-09T19:00:00Z');
      expectProblem(await save([fine, match]), { status: 409, code });
    }
    const finals = [1, 2].map((day) =>
      cup.planned(final, [null, null], `2028-07-0${day}T19:00:00Z`)
    );
    expectProblem(await save(finals), { status: 409, code: 'match.round_full' });
    expect(await matchRows()).toBe(1);
  });

  it('saves one of two lists that arrive at the same moment, when only one of them fits', async () => {
    const final = cup.planned(cup.round('final'), ['Spain', 'Germany'], '2028-07-09T19:00:00.000Z');
    const save = () =>
      keeper('POST', `/api/v1/seasons/${cup.season.id}/save-matches`, { matches: [final] });

    const answers = await Promise.all([save(), save(), save()]);

    expect(answers.map(({ statusCode }) => statusCode).sort()).toEqual([200, 409, 409]);
  });

  it('answers 400 naming every invalid field, and 404 to no season', async () => {
    const other = await addCup(keeper, '2032');
    const [foreign] = await other.save(
      other.planned(other.round('final'), [null, null], '2032-07-09T19:00:00Z')
    );
    const spain = cup.team('Spain').id;

    const unknown = await save([
      {
        matchId: foreign?.id,
        roundId: other.round('matchday'),
        kickOff: '2028-06-14T19:00:00Z',
        homeTeamId: other.team('Spain').id,
        awayTeamId: missing,
      },
      {
        ...cup.planned(cup.round('final'), ['Spain', null], '2028-07-09T19:00:00Z'),
        awayTeamId: spain,
      },
    ]);
    const malformed = await save([{ matchId: null, roundId: 'final', kickOff: 'tomorrow' }]);

    expect(flawsIn(expectProblem(unknown, { status: 400, code: 'request.invalid' }))).toEqual([
      '/matches/0/matchId unknown_match',
      '/matches/0/roundId unknown_round',
      '/matches/0/homeTeamId unknown_team',
      '/matches/0/awayTeamId unknown_team',
      '/matches/1/awayTeamId same_team',
    ]);
    const problem = expectProblem(malformed, { status: 400, code: 'request.invalid' });
    expect(flawsIn(problem).map((flaw) => flaw.split(' ')[0])).toEqual([
      '/matches/0/roundId',
      '/matches/0/kickOff',
      '/matches/0/homeTeamId',
      '/matches/0/awayTeamId',
    ]);
    const fine = cup.planned(cup.round('final'), [null, null], '2028-07-09T19:00:00Z');
    expectProblem(await save([fine], missing), { status: 404, code: 'season.not_found' });
  });

  it('answers 400 to a number or an origin that is none, and to one for the match of a group', async () => {
    const final = cup.planned(cup.round('final'), [null, null], '2028-07-09T19:00:00Z');
    const opening = cup.planned(
      cup.round('matchday'),
      ['Spain', 'Croatia'],
      '2028-06-14T19:00:00Z'
    );

    const malformed = await save([
      { ...final, number: 0, homeOrigin: 'a1', awayOrigin: 'W0' },
      { ...final, number: 1000, homeOrigin: '1', awayOrigin: `3${'ABCDEFGHI'.repeat(3)}` },
    ]);
    const inGroup = await save([{ ...opening, number: 1, homeOrigin: 'W25', awayOrigin: '1A' }]);

    const problem = expectProblem(malformed, { status: 400, code: 'request.invalid' });
    expect(flawsIn(problem).map((flaw) => flaw.split(' ')[0])).toEqual([
      '/matches/0/number',
      '/matches/0/homeOrigin',
      '/matches/0/awayOrigin',
      '/matches/1/number',
      '/matches/1/homeOrigin',
      '/matches/1/awayOrigin',
    ]);
    expect(flawsIn(expectProblem(inGroup, { status: 400, code: 'request.invalid' }))).toEqual([
      '/matches/0/number not_in_knockout',
      '/matches/0/homeOrigin not_in_knockout',
      '/matches/0/awayOrigin not_in_knockout',
    ]);
  });
});

describe('GET /api/v1/rounds/{roundId}', () => {
  it('answers 404 to no round', async () => {
    expectProblem(await keeper('GET', `/api/v1/rounds/${missing}`), {
      status: 404,
      code: 'round.not_found',
    });
  });
});

describe('PATCH /api/v1/matches/{matchId}', () => {
  it('changes the kick-off and the teams, each on its own', async () => {
    const final = cup.round('final');
    const [match] = await cup.save(cup.planned(final, [null, null], '2028-07-09T19:00:00Z'));
    const url = `/api/v1/matches/${match?.id}`;

    const moved = await keeper('PATCH', url, { kickOff: '2028-07-09T18:00:00Z' });
    const home = await keeper('PATCH', url, { homeTeamId: cup.team('Spain').id });
    const away = await keeper('PATCH', url, { awayTeamId: cup.team('Germany').id });
    const emptied = await keeper('PATCH', url, { homeTeamId: null });

    expect(moved.statusCode).toBe(200);
    expect(moved.json()).toEqual({
      ...match,
      kickOff: '2028-07-09T18:00:00.000Z',
      seasonId: cup.season.id,
      stage: 'knockout',
      round: { id: final, kind: 'final', position: 4 },
      pickCount: 0,
      winnerPickCount: 0,
    });
    expect([home, away, emptied].map((answer) => teamsOf(answer.json() as Match))).toEqual([
      'Spain - ?',
      'Spain - Germany',
      '? - Germany',
    ]);
    expect((await keeper('GET', url)).json()).toEqual(emptied.json());
    expect(logs.find('match.updated').at(-1)).toMatchObject({ matchId: match?.id });
  });

  it('changes the number and the origins, each on its own', async () => {
    const semiFinals = cup.round('semi_finals');
    const [match] = await cup.save(cup.planned(semiFinals, ['Spain', null], hoursAgo(-48)));
    const url = `/api/v1/matches/${match?.id}`;

    for (const change of [{ number: 29 }, { homeOrigin: 'W25' }, { awayOrigin: 'W27' }]) {
      expect((await keeper('PATCH', url, change)).json()).toMatchObject(change);
    }
    const emptied = await keeper('PATCH', url, { number: null, homeOrigin: null });

    expect(emptied.json()).toMatchObject({
      number: null,
      kickOff: match?.kickOff,
      homeTeam: cup.team('Spain'),
      awayTeam: null,
      homeOrigin: null,
      awayOrigin: 'W27',
    });
  });

  it('answers 409 to a change that breaks a rule, 400 to no change or a wrong team, and 404 to no match', async () => {
    const matchday = cup.round('matchday');
    const [match] = await cup.save(
      cup.planned(matchday, ['Spain', 'Croatia'], '2028-06-14T19:00:00Z'),
      cup.planned(matchday, ['Italy', 'Albania'], '2028-06-15T19:00:00Z')
    );
    const url = `/api/v1/matches/${match?.id}`;

    expectProblem(await keeper('PATCH', url, { awayTeamId: cup.team('Italy').id }), {
      status: 409,
      code: 'match.team_busy',
    });
    expectProblem(await keeper('PATCH', url, { awayTeamId: null }), {
      status: 409,
      code: 'match.team_missing',
    });
    expectProblem(await keeper('PATCH', url, {}), { status: 400, code: 'request.invalid' });
    const twice = await keeper('PATCH', url, { awayTeamId: cup.team('Spain').id });
    expect(flawsIn(expectProblem(twice, { status: 400, code: 'request.invalid' }))).toEqual([
      '/awayTeamId same_team',
    ]);
    expectProblem(
      await keeper('PATCH', `/api/v1/matches/${missing}`, { kickOff: '2028-06-14T19:00:00Z' }),
      { status: 404, code: 'match.not_found' }
    );
    expect(((await keeper('GET', url)).json() as MatchDetail).awayTeam).toEqual(
      cup.team('Croatia')
    );
  });
});

describe('DELETE /api/v1/matches/{matchId}', () => {
  it('removes the match, and answers 404 the second time', async () => {
    const [match] = await cup.save(
      cup.planned(cup.round('final'), [null, null], '2028-07-09T19:00:00Z')
    );
    const url = `/api/v1/matches/${match?.id}`;

    expect((await keeper('DELETE', url)).statusCode).toBe(204);
    expectProblem(await keeper('DELETE', url), { status: 404, code: 'match.not_found' });
    expect(logs.find('match.removed').at(-1)).toMatchObject({ matchId: match?.id });
  });
});

describe('a match with its result', () => {
  it('keeps its teams and its kick-off until the result is removed', async () => {
    const matchday = cup.round('matchday');
    const planned = cup.planned(matchday, ['Spain', 'Croatia'], hoursAgo(3));
    const [match] = await cup.save(planned);
    const url = `/api/v1/matches/${match?.id}`;
    expect((await keeper('PUT', `${url}/result`, goalless)).statusCode).toBe(200);

    const refusals = [
      await keeper('PATCH', url, { kickOff: hoursAgo(4) }),
      await keeper('PATCH', url, { awayTeamId: cup.team('Italy').id }),
      await keeper('DELETE', url),
      await save([{ ...planned, matchId: match?.id, kickOff: hoursAgo(4) }]),
      await save([{ ...planned, matchId: match?.id, roundId: cup.round('matchday', 2) }]),
    ];

    for (const refusal of refusals) {
      expectProblem(refusal, { status: 409, code: 'match.has_result' });
    }
    expect((await keeper('DELETE', `${url}/result`)).statusCode).toBe(204);
    expect((await keeper('DELETE', url)).statusCode).toBe(204);
  });

  it('takes its number and its places in the bracket all the same', async () => {
    const teams = ['Spain', 'Germany'] as const;
    const planned = cup.planned(cup.round('semi_finals'), teams, hoursAgo(3));
    const [match] = await cup.save(planned);
    const url = `/api/v1/matches/${match?.id}`;
    const result = { ...goalless, afterNinetyMinutes: { home: 1, away: 0 } };
    expect((await keeper('PUT', `${url}/result`, result)).statusCode).toBe(200);
    const place = { number: 13, homeOrigin: 'W9', awayOrigin: 'W11' };

    const changed = await keeper('PATCH', url, place);
    const saved = await save([{ ...planned, ...place, matchId: match?.id, number: 14 }]);

    expect(changed.statusCode).toBe(200);
    expect(changed.json()).toMatchObject({ ...match, ...place, resultMissing: false, result });
    expect(saved.json()).toMatchObject({ items: [{ ...place, number: 14, result }] });
  });
});

describe('the matches that wait for their result', () => {
  it('started two hours ago or earlier, and the season names and counts them', async () => {
    const [first, second] = [cup.round('matchday', 1), cup.round('matchday', 2)];
    const saved = await cup.save(
      cup.planned(first, ['Spain', 'Croatia'], hoursAgo(50)),
      cup.planned(first, ['Italy', 'Albania'], hoursAgo(49)),
      cup.planned(second, ['Spain', 'Italy'], hoursAgo(3)),
      cup.planned(second, ['Croatia', 'Albania'], hoursAgo(1)),
      cup.planned(cup.round('final'), [null, null], hoursAgo(-24))
    );
    await keeper('PUT', `/api/v1/matches/${saved[0]?.id}/result`, goalless);
    await addCup(keeper, '2032');

    const season = (await keeper('GET', `/api/v1/seasons/${cup.season.id}`)).json() as SeasonDetail;
    const { items } = (await keeper('GET', '/api/v1/seasons')).json() as { items: Season[] };

    expect(season.missingResults).toBe(2);
    expect(season.matchesWithoutResult).toEqual([saved[1], saved[2]]);
    expect(saved.map(({ resultMissing }) => resultMissing)).toEqual([
      true,
      true,
      true,
      false,
      false,
    ]);
    expect(season.stages[0]?.rounds).toMatchObject([
      { knownMatches: 2, missingResults: 1 },
      { knownMatches: 2, missingResults: 1 },
      { knownMatches: 0, missingResults: 0 },
    ]);
    expect(items.map(({ name, missingResults }) => `${name}: ${missingResults}`)).toEqual([
      '2032: 0',
      '2028: 2',
    ]);
  });

  it('are counted over every season for the keeper, and for nobody else', async () => {
    const other = await addCup(keeper, '2032');
    const played = await addPlayedMatch(cup);
    await addPlayedMatch(other);
    await addMatch(cup, hoursAgo(1), cup.round('final'));
    const missingFor = async (person: Call) =>
      (await person('GET', '/api/v1/me')).json().missingResults;

    expect(await missingFor(keeper)).toBe(2);
    expect(await missingFor(stranger)).toBe(0);

    await keeper('PUT', `/api/v1/matches/${played}/result`, goalless);
    expect(await missingFor(keeper)).toBe(1);
  });
});

describe('what a match holds on to', () => {
  it('is its teams: they can be renamed, and neither move to another group nor go', async () => {
    const [match] = await cup.save(
      cup.planned(cup.round('matchday'), ['Spain', 'Croatia'], '2028-06-14T19:00:00Z')
    );
    const [spain, croatia] = [cup.team('Spain'), cup.team('Croatia')];
    const names = { en: 'Croatia', es: 'Croacia' };
    const renamed = await keeper('PATCH', `/api/v1/teams/${croatia.id}`, {
      groupId: croatia.groupId,
      names,
    });

    expect(renamed.statusCode).toBe(200);
    for (const refusal of [
      await keeper('PATCH', `/api/v1/teams/${spain.id}`, { groupId: cup.team('Germany').groupId }),
      await keeper('DELETE', `/api/v1/teams/${spain.id}`),
      await keeper('DELETE', `/api/v1/teams/${croatia.id}`),
    ]) {
      expectProblem(refusal, { status: 409, code: 'team.has_matches' });
    }
    expect((await keeper('DELETE', `/api/v1/matches/${match?.id}`)).statusCode).toBe(204);
    expect((await keeper('DELETE', `/api/v1/teams/${spain.id}`)).statusCode).toBe(204);
  });

  it('is its teams, also when one should go while the match is saved', async () => {
    const response = await whileSeasonChanges(server.app, cup.season.id, {
      call: () => keeper('DELETE', `/api/v1/teams/${cup.team('Spain').id}`),
      change: (tx) => tx.insert(matches).values(opener()),
    });

    expectProblem(response, { status: 409, code: 'team.has_matches' });
  });

  it('goes with the season', async () => {
    const [match] = await cup.save(
      cup.planned(cup.round('matchday'), ['Spain', 'Croatia'], hoursAgo(3))
    );
    await keeper('PUT', `/api/v1/matches/${match?.id}/result`, goalless);

    expect((await keeper('DELETE', `/api/v1/seasons/${cup.season.id}`)).statusCode).toBe(204);
    expect(await matchRows()).toBe(0);
  });

  it('goes with the season, also when it is saved while the season goes', async () => {
    const response = await whileSeasonChanges(server.app, cup.season.id, {
      call: () => keeper('DELETE', `/api/v1/seasons/${cup.season.id}`),
      change: (tx) => tx.insert(matches).values(opener()),
    });

    expect(response.statusCode).toBe(204);
    expect(await matchRows()).toBe(0);
  });
});
