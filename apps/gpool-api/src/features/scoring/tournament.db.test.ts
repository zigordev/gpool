import { asc, sql } from 'drizzle-orm';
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
}

const worth = {
  classic: { exact: 10, difference: 0, outcome: 5 },
  simple: { exact: 3, difference: 0, outcome: 1 },
  four_three_two: { exact: 4, difference: 3, outcome: 2 },
} as const satisfies Record<RuleSetId, object>;

const sets = Object.keys(worth) as RuleSetId[];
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

async function countInSql(set: RuleSetId, roundId: string | null): Promise<Place[]> {
  const { exact, difference, outcome } = worth[set];
  const { rows } = await server.app.db.execute<Place & Record<string, unknown>>(sql`
    WITH ended AS (
      SELECT
        match_id,
        coalesce(home_goals_after_extra_time, home_goals) AS home,
        coalesce(away_goals_after_extra_time, away_goals) AS away
      FROM results JOIN matches ON matches.id = match_id
      WHERE ${roundId}::uuid IS NULL OR round_id = ${roundId}::uuid
    ), judged AS (
      SELECT
        member_id,
        home_goals = home AND away_goals = away AS exact,
        home_goals - away_goals = home - away AND home <> away AS difference,
        sign(home_goals - away_goals) = sign(home - away) AS outcome
      FROM score_picks JOIN ended USING (match_id)
    ), counted AS (
      SELECT
        name,
        count(*) FILTER (WHERE exact) AS exact,
        count(*) FILTER (WHERE difference AND NOT exact) AS near,
        count(*) FILTER (WHERE outcome) AS outcome
      FROM pool_members
      JOIN users ON users.id = user_id
      LEFT JOIN judged ON member_id = pool_members.id
      WHERE pool_id = ${pools.get(set)?.id}
      GROUP BY users.id
    ), summed AS (
      SELECT
        *,
        exact * ${exact}::int
          + near * ${Math.max(difference, outcome)}::int
          + (outcome - near - exact) * ${outcome}::int AS points
      FROM counted
    )
    SELECT
      name,
      rank() OVER (ORDER BY points DESC, exact DESC, outcome DESC)::int AS position,
      points::int,
      exact::int AS "exactScores"
    FROM summed
  `);
  return byName(rows);
}

async function play({ id, knockout }: Round, number: number): Promise<void> {
  for (const match of matches.filter(({ roundId }) => roundId === id)) {
    const [ninety, ending = {}] = drawResult(knockout);
    endings.add(Object.keys(ending).join(' and '));
    await saveResult(keeper, match.id, ninety, ending);
  }
  await untilCounted();
  for (const set of sets) {
    const { members, latestRound } = await read<Standings>(
      ada,
      `/api/v1/pools/${pools.get(set)?.id}/standings`
    );
    compared.push({
      when: `${set} after round ${number}`,
      shown: {
        roundId: latestRound?.id,
        overall: placesOf(members),
        thisRound: placesOf(latestRound?.members ?? []),
      },
      counted: {
        roundId: id,
        overall: await countInSql(set, null),
        thisRound: await countInSql(set, id),
      },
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
  it('gives everyone the points and the place of a count in SQL, after every round', () => {
    expect(matches).toHaveLength(104);
    expect(endings).toEqual(new Set(['', 'extraTime', 'extraTime and shootOut']));
    expect(compared).toHaveLength(rounds.length * sets.length);
    for (const { when, shown, counted } of compared) {
      expect(shown, when).toEqual(counted);
    }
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

  it('leaves nobody a point once every result is removed', async () => {
    for (const { id } of matches) {
      expect((await keeper('DELETE', `/api/v1/matches/${id}/result`)).statusCode).toBe(204);
    }
    await untilCounted();

    expect(await ledger()).toEqual([]);
  });
});
