import { asc, type SQL, sql } from 'drizzle-orm';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { addCupWith, hoursAgo } from '../../../test/cup.ts';
import { type Ending, saveResult } from '../../../test/picks.ts';
import { makePool, read } from '../../../test/pools.ts';
import { type Call, keeperEmail, useSignedInApp } from '../../../test/signed-in.ts';
import { ledgerLines, poolMembers, scorePicks, users } from '../../db/schema.ts';
import type { Match } from '../matches/schemas.ts';
import type { Pool } from '../pools/schemas.ts';
import type { RuleSetId } from '../rules/schemas.ts';
import type { Standing, Standings } from '../standings/schemas.ts';
import { scoreMatch } from './service.ts';

interface Round {
  readonly id: string;
  readonly teams: readonly string[];
  readonly knockout: boolean;
}

interface Place {
  readonly name: string;
  readonly position: number;
  readonly points: number;
  readonly exactScores: number;
}

interface Count {
  readonly roundId: string | undefined;
  readonly overall: readonly Place[];
  readonly thisRound: readonly Place[];
  readonly movement: Readonly<Record<string, number | null>>;
}

interface Points {
  readonly exact: number;
  readonly difference: number;
  readonly outcome: number;
}

const points: Record<RuleSetId, Points> = {
  classic: { exact: 10, difference: 0, outcome: 5 },
  simple: { exact: 3, difference: 0, outcome: 1 },
  four_three_two: { exact: 4, difference: 3, outcome: 2 },
};

const pointsLater: Record<RuleSetId, Points> = {
  classic: { exact: 9, difference: 9, outcome: 4 },
  simple: { exact: 0, difference: 3, outcome: 2 },
  four_three_two: { exact: 1, difference: 0, outcome: 0 },
};

const sets = Object.keys(points) as RuleSetId[];
const groups = Object.fromEntries(
  [...'ABCDEFGHIJKL'].map((letter) => [letter, [1, 2, 3, 4].map((place) => `${letter}${place}`)])
);
const meetings = [
  [0, 1, 2, 3],
  [0, 2, 1, 3],
  [0, 3, 1, 2],
];
const { server, signIn } = useSignedInApp({ pollingIntervalSeconds: 0.5 });
const pools = new Map<RuleSetId, Pool>();
const endings = new Set<string>();
const compared: { readonly when: string; readonly shown: Count; readonly counted: Count }[] = [];
let keeper: Call;
let ada: Call;
let rounds: readonly Round[];
let matches: readonly Match[];

function diceFrom(seed: number): (sides: number) => number {
  let state = seed;
  return (sides) => {
    state = (state * 48_271) % 2_147_483_647;
    return state % sides;
  };
}

const dice = diceFrom(2026);
const goals = () => [0, 0, 1, 1, 1, 2, 2, 3][dice(8)] as number;

function teamsIn(round: number, count: number): string[] {
  const everyGroup = Object.values(groups);
  const order = meetings[round];
  return order === undefined
    ? everyGroup.flat().slice(0, count)
    : everyGroup.flatMap((group) => order.map((place) => group[place] as string));
}

async function drawTournament(): Promise<void> {
  const cup = await addCupWith(keeper, { name: '2026', size: 48, groups });
  rounds = cup.season.stages
    .flatMap((stage) => stage.rounds.map((round) => ({ ...round, stage: stage.kind })))
    .map(({ id, matchCount, stage }, index) => ({
      id,
      teams: teamsIn(index, matchCount * 2),
      knockout: stage === 'knockout',
    }));
  const planned = rounds.flatMap(({ id, teams }) =>
    teams.flatMap((home, index) =>
      index % 2 === 0 ? [{ roundId: id, teams: [home, teams[index + 1] as string] as const }] : []
    )
  );
  matches = await cup.save(
    ...planned.map(({ roundId, teams }, index) =>
      cup.planned(roundId, teams, hoursAgo(planned.length + 3 - index))
    )
  );
  for (const set of sets) {
    pools.set(set, await makePool(ada, cup.season.id, set, set));
  }
}

async function everyonePicks(): Promise<void> {
  const { db } = server.app;
  for (let number = 1; number <= 24; number += 1) {
    const picks = matches.flatMap(({ id }) =>
      dice(10) === 0 ? [] : [{ matchId: id, homeGoals: goals(), awayGoals: goals() }]
    );
    const [person] = await db
      .insert(users)
      .values({
        name: `Guesser ${number}`,
        email: `guesser-${number}@example.com`,
        emailVerified: true,
      })
      .returning({ id: users.id });
    const userId = person?.id as string;
    const members = await db
      .insert(poolMembers)
      .values(
        [...pools.values()].map(({ id }) => ({ poolId: id, userId, role: 'member' as const }))
      )
      .returning({ id: poolMembers.id });
    await db
      .insert(scorePicks)
      .values(members.flatMap(({ id }) => picks.map((pick) => ({ memberId: id, ...pick }))));
  }
}

function drawResult(knockout: boolean): readonly [ninety: string, ending?: Ending] {
  const [home, away] = [goals(), goals()];
  const ninety = `${home}-${away}`;
  if (!knockout || home !== away) {
    return [ninety];
  }
  const [homeLater, awayLater] = [home + dice(2), away + dice(2)];
  const extraTime = `${homeLater}-${awayLater}`;
  return homeLater === awayLater
    ? [ninety, { extraTime, shootOut: dice(2) === 0 ? '4-3' : '1-3' }]
    : [ninety, { extraTime }];
}

async function untilCounted(): Promise<void> {
  await vi.waitFor(
    async () => {
      const { rows } = await server.app.db.execute(
        sql`SELECT count(*)::int AS waiting FROM pgboss.job WHERE state < 'completed'`
      );
      expect(rows[0]?.waiting).toBe(0);
    },
    { timeout: 20_000, interval: 50 }
  );
}

function byName(places: readonly Place[]): Place[] {
  return places.toSorted((one, other) => (one.name < other.name ? -1 : 1));
}

function placesOf(members: readonly Standing[]): Place[] {
  return byName(
    members.map(({ name, position, points, matchScores }) => ({
      name,
      position,
      points,
      exactScores: matchScores.exactScore,
    }))
  );
}

async function countInSql(
  set: RuleSetId,
  { exact, difference, outcome }: Points,
  whichRounds: SQL
): Promise<Place[]> {
  const { rows } = await server.app.db.execute<Place & Record<string, unknown>>(sql`
    WITH ended AS (
      SELECT
        match_id,
        coalesce(home_goals_after_extra_time, home_goals) AS home,
        coalesce(away_goals_after_extra_time, away_goals) AS away
      FROM results JOIN matches ON matches.id = match_id
      WHERE ${whichRounds}
    ), judged AS (
      SELECT
        member_id,
        home_goals = home AND away_goals = away AS exact,
        home_goals - away_goals = home - away AND home <> away AS difference,
        sign(home_goals - away_goals) = sign(home - away) AS outcome
      FROM score_picks JOIN ended USING (match_id)
    ), paid AS (
      SELECT
        member_id,
        exact AND ${exact}::int > 0 AS exact,
        greatest(
          exact::int * ${exact}::int,
          difference::int * ${difference}::int,
          outcome::int * ${outcome}::int
        ) AS points
      FROM judged
    ), summed AS (
      SELECT
        name,
        coalesce(sum(points), 0)::int AS points,
        (count(*) FILTER (WHERE exact))::int AS "exactScores",
        count(*) FILTER (WHERE points > 0) AS paid
      FROM pool_members
      JOIN users ON users.id = user_id
      LEFT JOIN paid ON member_id = pool_members.id
      WHERE pool_id = ${pools.get(set)?.id}
      GROUP BY users.id
    )
    SELECT
      name,
      rank() OVER (ORDER BY points DESC, "exactScores" DESC, paid DESC)::int AS position,
      points,
      "exactScores"
    FROM summed
  `);
  return byName(rows);
}

async function shownIn(set: RuleSetId): Promise<Count> {
  const url = `/api/v1/pools/${pools.get(set)?.id}/standings`;
  const { members, latestRound } = await read<Standings>(ada, url);
  return {
    roundId: latestRound?.id,
    overall: placesOf(members),
    thisRound: placesOf(latestRound?.members ?? []),
    movement: Object.fromEntries(members.map(({ name, movement }) => [name, movement])),
  };
}

async function countedBy(
  worth: typeof points,
  set: RuleSetId,
  roundId: string | undefined
): Promise<Count> {
  const latest = sql`${roundId ?? null}::uuid`;
  const overall = await countInSql(set, worth[set], sql`true`);
  const before = await countInSql(set, worth[set], sql`round_id <> ${latest}`);
  const placeBefore = new Map(before.map(({ name, position }) => [name, position]));
  const hadPoints = before.some(({ points }) => points > 0);
  const movement = overall.map(({ name, position }): [string, number | null] => [
    name,
    hadPoints ? (placeBefore.get(name) ?? Number.NaN) - position : null,
  ]);
  return {
    roundId,
    overall,
    thisRound: await countInSql(set, worth[set], sql`round_id = ${latest}`),
    movement: Object.fromEntries(movement),
  };
}

async function changePoints(worth: typeof points): Promise<void> {
  for (const [set, { exact, difference, outcome }] of Object.entries(worth)) {
    const url = `/api/v1/pools/${pools.get(set as RuleSetId)?.id}/rules`;
    const matchScores = { exactScore: exact, goalDifference: difference, outcome };
    expect((await ada('PUT', url, { matchScores })).statusCode).toBe(200);
  }
  await untilCounted();
}

async function play({ id, knockout }: Round, number: number): Promise<void> {
  for (const match of matches.filter(({ roundId }) => roundId === id)) {
    const [ninety, ending = {}] = drawResult(knockout);
    endings.add(Object.keys(ending).join(' and '));
    await saveResult(keeper, match.id, ninety, ending);
  }
  await untilCounted();
  for (const set of sets) {
    compared.push({
      when: `${set} after round ${number}`,
      shown: await shownIn(set),
      counted: await countedBy(points, set, id),
    });
  }
}

async function ledger(): Promise<unknown[]> {
  return server.app.db
    .select({
      memberId: ledgerLines.memberId,
      matchId: ledgerLines.matchId,
      rule: ledgerLines.rule,
      points: ledgerLines.points,
    })
    .from(ledgerLines)
    .orderBy(asc(ledgerLines.memberId), asc(ledgerLines.matchId));
}

beforeAll(async () => {
  keeper = await signIn(keeperEmail);
  ada = await signIn('ada@example.com', 'Ada');
  await drawTournament();
  await everyonePicks();
  for (const [index, round] of rounds.entries()) {
    await play(round, index + 1);
  }
});

describe('a whole tournament with made-up scores, played with each set of rules', () => {
  it('gives everyone the points, the place and the movement of a count in SQL, after every round', () => {
    expect(matches).toHaveLength(104);
    expect(endings).toEqual(new Set(['', 'extraTime', 'extraTime and shootOut']));
    expect(compared).toHaveLength(rounds.length * sets.length);
    for (const { when, shown, counted } of compared) {
      expect(shown, when).toEqual(counted);
    }
    const moves = compared.map(({ shown }) => Object.values(shown.movement));
    expect(moves.slice(0, sets.length).flat()).toEqual(Array(25 * sets.length).fill(null));
    expect(moves.slice(sets.length).flat()).not.toContain(null);
  });

  it('changes nothing when every match is counted once more', async () => {
    const { db } = server.app;
    const before = await db.select().from(ledgerLines).orderBy(asc(ledgerLines.id));

    for (const { id } of matches) {
      expect(await scoreMatch(db, id)).toEqual({ pools: sets.length, changed: 0 });
    }

    expect(await db.select().from(ledgerLines).orderBy(asc(ledgerLines.id))).toEqual(before);
  });

  it('gives the same points in any order', async () => {
    const { db } = server.app;
    const before = await ledger();
    await db.delete(ledgerLines);

    for (const { id } of matches.toReversed()) {
      await scoreMatch(db, id);
    }

    expect(await ledger()).toEqual(before);
  });

  it('gives everyone the points of other rules when an admin changes them, and the first ones when they come back', async () => {
    const before = await ledger();

    await changePoints(pointsLater);

    const last = rounds.at(-1)?.id;
    for (const set of sets) {
      expect(await shownIn(set), set).toEqual(await countedBy(pointsLater, set, last));
    }
    await changePoints(points);
    expect(await ledger()).toEqual(before);
  });

  it('leaves nobody a point once every result is removed', async () => {
    for (const { id } of matches) {
      expect((await keeper('DELETE', `/api/v1/matches/${id}/result`)).statusCode).toBe(204);
    }
    await untilCounted();

    expect(await ledger()).toEqual([]);
  });
});
