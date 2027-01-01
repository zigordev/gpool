import { asc, type SQL, sql } from 'drizzle-orm';
import { type BracketPicks, drawBracket, type GroupPick, type TournamentTree } from 'gpool-bracket';
import { beforeAll, describe, expect, it } from 'vitest';
import { addCupWith, type Cup, hoursAgo } from '../../../test/cup.ts';
import { untilCounted } from '../../../test/jobs.ts';
import { type Ending, saveResult } from '../../../test/picks.ts';
import { makePool, read } from '../../../test/pools.ts';
import { type Call, keeperEmail, useSignedInApp } from '../../../test/signed-in.ts';
import { world } from '../../../test/trees.ts';
import {
  groupPicks,
  ledgerLines,
  poolMembers,
  scorePicks,
  users,
  winnerPicks,
} from '../../db/schema.ts';
import type { Match } from '../matches/schemas.ts';
import type { Pool } from '../pools/schemas.ts';
import type { RuleSetId, Rules } from '../rules/schemas.ts';
import type { RoundKind } from '../seasons/formats.ts';
import type { Standing, Standings } from '../standings/schemas.ts';
import { scoreMatch, scoreSeason } from './service.ts';

interface Round {
  readonly id: string;
  readonly kind: RoundKind;
  readonly matches: readonly Match[];
}

interface Place {
  readonly name: string;
  readonly position: number;
  readonly points: number;
  readonly exactScores: number;
  readonly bracket: number | null;
}

interface Count {
  readonly roundId: string | undefined;
  readonly overall: readonly Place[];
  readonly thisRound: readonly Place[];
  readonly movement: Readonly<Record<string, number | null>>;
}

interface RoundWorth {
  readonly kind: RoundKind;
  readonly exact_match: number;
  readonly right_round: number;
  readonly winner: number;
}

interface Worth {
  readonly exact: number;
  readonly difference: number;
  readonly outcome: number;
  readonly bracket?: readonly RoundWorth[];
}

type Drawn = readonly [ninety: string, ending: Ending];
type Goals = readonly [home: number, away: number];

function worthOf(...lines: string[]): RoundWorth[] {
  return lines.map((line) => {
    const [kind, ...numbers] = line.split(' ');
    const [exact_match = 0, right_round = 0, winner = 0] = numbers.map(Number);
    return { kind: kind as RoundKind, exact_match, right_round, winner };
  });
}

const points: Record<RuleSetId, Worth> = {
  classic: {
    exact: 10,
    difference: 0,
    outcome: 5,
    bracket: worthOf(
      'round_of_32 2 1 0',
      'round_of_16 4 2 0',
      'quarter_finals 6 3 0',
      'semi_finals 8 4 0',
      'third_place 0 0 5',
      'final 10 10 15'
    ),
  },
  simple: { exact: 3, difference: 0, outcome: 1 },
  four_three_two: { exact: 4, difference: 3, outcome: 2 },
};

const pointsLater: Record<RuleSetId, Worth> = {
  classic: { exact: 9, difference: 9, outcome: 4 },
  simple: { exact: 0, difference: 3, outcome: 2 },
  four_three_two: {
    exact: 1,
    difference: 0,
    outcome: 0,
    bracket: worthOf(
      'round_of_32 0 1 0',
      'round_of_16 5 0 0',
      'quarter_finals 0 0 0',
      'semi_finals 7 7 0',
      'third_place 0 0 3',
      'final 0 0 20'
    ),
  },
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
const guesserCount = 24;
const { server, signIn } = useSignedInApp({ pollingIntervalSeconds: 0.5 });
const pools = new Map<RuleSetId, Pool>();
const drawn = new Map<string, Drawn>();
const truth = { groups: new Map<string, GroupPick>(), winners: new Map<string, string>() };
const scoresOf: { readonly memberIds: string[]; readonly picks: Map<string, Goals> }[] = [];
const compared: { readonly when: string; readonly shown: Count; readonly counted: Count }[] = [];
let perfect: string;
let keeper: Call;
let ada: Call;
let cup: Cup<string>;
let rounds: readonly Round[];
let tree: TournamentTree;

function diceFrom(seed: number): (sides: number) => number {
  let state = seed;
  return (sides) => {
    state = (state * 48_271) % 2_147_483_647;
    return state % sides;
  };
}

const dice = diceFrom(2026);
const goals = () => [0, 0, 1, 1, 1, 2, 2, 3][dice(8)] as number;

function shuffled<Item>(items: readonly Item[]): Item[] {
  const left = [...items];
  return items.map(() => left.splice(dice(left.length), 1)[0] as Item);
}

function wildCards(): Set<string> {
  return new Set(shuffled(Object.keys(groups)).slice(0, 8));
}

function isKnockout({ kind }: Pick<Round, 'kind'>): boolean {
  return kind !== 'matchday';
}

async function planTournament(): Promise<void> {
  cup = await addCupWith(keeper, { name: '2026', size: 48, groups });
  const plan = cup.season.stages.flatMap((stage) => stage.rounds);
  const planned = plan.flatMap(({ id, kind }, day) => {
    if (kind === 'matchday') {
      return Object.values(groups).flatMap((group) => {
        const [first, second, third, fourth] = (meetings[day] as number[]).map(
          (place) => group[place] as string
        ) as [string, string, string, string];
        return [cup.planned(id, [first, second], ''), cup.planned(id, [third, fourth], '')];
      });
    }
    return world[kind as keyof typeof world].map((line) => {
      const [number, homeOrigin = null, awayOrigin = null] = line.split(' ');
      return {
        ...cup.planned(id, [null, null], ''),
        number: Number(number),
        homeOrigin,
        awayOrigin,
      };
    });
  });
  const saved = await cup.save(
    ...planned.map((match, index) => ({
      ...match,
      kickOff: hoursAgo(planned.length + 3 - index),
    }))
  );
  rounds = plan.map(({ id, kind }) => ({
    id,
    kind,
    matches: saved.filter(({ roundId }) => roundId === id),
  }));
  tree = {
    groups: (cup.season.stages[0]?.groups ?? []).map(({ id, name }) => ({
      id,
      name,
      teamIds: (groups[name as string] as string[]).map((team) => cup.team(team).id),
    })),
    matches: rounds
      .filter(isKnockout)
      .flatMap(({ matches }) =>
        matches.map((match) => ({ ...match, homeTeamId: null, awayTeamId: null }))
      ),
  };
  for (const set of sets) {
    pools.set(set, await makePool(ada, cup.season.id, set, set));
  }
}

function drawResult(knockout: boolean): Drawn {
  const [home, away] = [goals(), goals()];
  const ninety = `${home}-${away}`;
  if (!knockout || home !== away) {
    return [ninety, {}];
  }
  const [homeLater, awayLater] = [home + dice(2), away + dice(2)];
  const extraTime = `${homeLater}-${awayLater}`;
  return homeLater === awayLater
    ? [ninety, { extraTime, shootOut: dice(2) === 0 ? '4-3' : '1-3' }]
    : [ninety, { extraTime }];
}

function drawTournament(): void {
  const wild = wildCards();
  for (const { id, name, teamIds } of tree.groups) {
    truth.groups.set(id, { teamIds: shuffled(teamIds), wildCard: wild.has(name as string) });
  }
  for (const round of rounds) {
    const { ties } = drawBracket(tree, truth);
    for (const { id } of round.matches) {
      const [ninety, ending] = drawResult(isKnockout(round));
      drawn.set(id, [ninety, ending]);
      const tie = ties.get(id);
      if (tie !== undefined) {
        const [home = 0, away = 0] = (ending.shootOut ?? ending.extraTime ?? ninety)
          .split('-')
          .map(Number);
        truth.winners.set(id, (home > away ? tie.home : tie.away) as string);
      }
    }
  }
}

function guessBracket(): BracketPicks {
  const wild = wildCards();
  const orders = new Map<string, GroupPick>();
  for (const { id, name, teamIds } of tree.groups) {
    const right = truth.groups.get(id) as GroupPick;
    if (dice(12) > 0) {
      orders.set(id, {
        teamIds: dice(2) === 0 ? right.teamIds : shuffled(teamIds),
        wildCard: wild.has(name as string),
      });
    }
  }
  const winners = new Map<string, string>();
  for (const { id } of tree.matches) {
    const tie = drawBracket(tree, { groups: orders, winners }).ties.get(id);
    const sides = [tie?.home ?? null, tie?.away ?? null];
    const right = truth.winners.get(id) as string;
    const winner = sides.includes(right) && dice(3) > 0 ? right : shuffled(sides)[0];
    if (winner && dice(20) > 0) {
      winners.set(id, winner);
    }
  }
  return { groups: orders, winners };
}

async function addGuesser(number: number, bracket: BracketPicks): Promise<string> {
  const { db } = server.app;
  const name = `Guesser ${number}`;
  const [person] = await db
    .insert(users)
    .values({ name, email: `guesser-${number}@example.com`, emailVerified: true })
    .returning({ id: users.id });
  const userId = person?.id as string;
  const members = await db
    .insert(poolMembers)
    .values([...pools.values()].map(({ id }) => ({ poolId: id, userId, role: 'member' as const })))
    .returning({ id: poolMembers.id });
  const memberIds = members.map(({ id }) => id);
  const inEveryPool = <Row extends object>(rows: readonly Row[]) =>
    memberIds.flatMap((memberId) => rows.map((row) => ({ memberId, ...row })));
  await db.insert(groupPicks).values(
    inEveryPool(
      [...bracket.groups].map(([groupId, { teamIds, wildCard }]) => ({
        groupId,
        teamIds: [...teamIds],
        wildCard,
      }))
    )
  );
  await db
    .insert(winnerPicks)
    .values(inEveryPool([...bracket.winners].map(([matchId, teamId]) => ({ matchId, teamId }))));
  const ties = [...drawBracket(tree, bracket).ties];
  const places = ties.flatMap(([match_id, { home, away }]) =>
    [home, away].flatMap((team_id) => (team_id === null ? [] : [{ match_id, team_id }]))
  );
  const winners = ties.flatMap(([match_id, { winner }]) =>
    winner === null ? [] : [{ match_id, team_id: winner }]
  );
  for (const [table, rows] of [
    ['guessed_places', places],
    ['guessed_winners', winners],
  ] as const) {
    await db.execute(sql`
      INSERT INTO ${sql.identifier(table)}
      SELECT member.id::uuid, row.match_id, row.team_id
      FROM jsonb_array_elements_text(${JSON.stringify(memberIds)}::jsonb) AS member (id)
      CROSS JOIN jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) AS row (match_id uuid, team_id uuid)
    `);
  }
  scoresOf.push({
    memberIds,
    picks: new Map(
      rounds
        .flatMap(({ matches }) => matches)
        .flatMap(({ id }) => (dice(10) === 0 ? [] : [[id, [goals(), goals()] as const]]))
    ),
  });
  return name;
}

async function everyoneGuesses(): Promise<void> {
  for (const table of ['guessed_places', 'guessed_winners']) {
    await server.app.db.execute(
      sql`CREATE TABLE ${sql.identifier(table)} (member_id uuid, match_id uuid, team_id uuid)`
    );
  }
  perfect = await addGuesser(1, truth);
  for (let number = 2; number <= guesserCount; number += 1) {
    await addGuesser(number, guessBracket());
  }
}

function byName(places: readonly Place[]): Place[] {
  return places.toSorted((one, other) => (one.name < other.name ? -1 : 1));
}

function placesOf(members: readonly Standing[]): Place[] {
  return byName(
    members.map(({ name, position, points, matchScores, bracket }) => ({
      name,
      position,
      points,
      exactScores: matchScores.exactScore,
      bracket: bracket?.points ?? null,
    }))
  );
}

async function countInSql(
  set: RuleSetId,
  { exact, difference, outcome, bracket }: Worth,
  counted: readonly Round[]
): Promise<Place[]> {
  const ids = JSON.stringify(counted.map(({ id }) => id));
  const inRounds: SQL = sql`round_id IN (SELECT id::uuid FROM jsonb_array_elements_text(${ids}::jsonb) AS round (id))`;
  const { rows } = await server.app.db.execute<Place & Record<string, unknown>>(sql`
    WITH ended AS (
      SELECT
        match_id,
        round_id,
        home_team_id,
        away_team_id,
        coalesce(home_goals_after_extra_time, home_goals) AS home,
        coalesce(away_goals_after_extra_time, away_goals) AS away,
        coalesce(home_shoot_out, 0) AS home_later,
        coalesce(away_shoot_out, 0) AS away_later
      FROM results JOIN matches ON matches.id = match_id
      WHERE ${inRounds}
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
    ), worth AS (
      SELECT rounds.id AS round_id, exact_match, right_round, winner
      FROM jsonb_to_recordset(${JSON.stringify(bracket ?? [])}::jsonb)
        AS worth (kind text, exact_match int, right_round int, winner int)
      JOIN rounds USING (kind)
    ), placed AS (
      SELECT round_id, matches.id AS match_id, team_id
      FROM matches
      CROSS JOIN LATERAL (VALUES (home_team_id), (away_team_id)) AS side (team_id)
      WHERE home_origin IS NOT NULL AND ${inRounds}
    ), foreseen AS (
      SELECT
        member_id,
        greatest(right_round, (guess.match_id = placed.match_id)::int * exact_match) AS points
      FROM guessed_places AS guess
      JOIN matches AS there ON there.id = guess.match_id
      JOIN placed ON placed.round_id = there.round_id AND placed.team_id = guess.team_id
      JOIN worth ON worth.round_id = there.round_id
      UNION ALL
      SELECT member_id, winner
      FROM guessed_winners AS guess
      JOIN ended USING (match_id)
      JOIN worth USING (round_id)
      WHERE guess.team_id = CASE
        WHEN (home, home_later) > (away, away_later) THEN home_team_id
        ELSE away_team_id
      END
    ), of_scores AS (
      SELECT
        member_id,
        sum(points) AS points,
        count(*) FILTER (WHERE exact) AS exact_scores,
        count(*) FILTER (WHERE points > 0) AS paid
      FROM paid GROUP BY member_id
    ), of_brackets AS (
      SELECT member_id, sum(points) AS points FROM foreseen GROUP BY member_id
    ), summed AS (
      SELECT
        name,
        (coalesce(of_scores.points, 0) + coalesce(of_brackets.points, 0))::int AS points,
        coalesce(exact_scores, 0)::int AS "exactScores",
        coalesce(paid, 0) AS paid,
        coalesce(of_brackets.points, 0)::int AS bracket
      FROM pool_members
      JOIN users ON users.id = user_id
      LEFT JOIN of_scores ON of_scores.member_id = pool_members.id
      LEFT JOIN of_brackets ON of_brackets.member_id = pool_members.id
      WHERE pool_id = ${pools.get(set)?.id}
    )
    SELECT
      name,
      rank() OVER (ORDER BY points DESC, "exactScores" DESC, paid DESC)::int AS position,
      points,
      "exactScores",
      bracket
    FROM summed
  `);
  return byName(bracket === undefined ? rows.map((row) => ({ ...row, bracket: null })) : rows);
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

async function countedBy(worth: typeof points, set: RuleSetId, latest: number): Promise<Count> {
  const overall = await countInSql(set, worth[set], rounds);
  const before = await countInSql(set, worth[set], rounds.slice(0, latest));
  const placeBefore = new Map(before.map(({ name, position }) => [name, position]));
  const hadPoints = before.some(({ points }) => points > 0);
  const movement = overall.map(({ name, position }): [string, number | null] => [
    name,
    hadPoints ? (placeBefore.get(name) ?? Number.NaN) - position : null,
  ]);
  return {
    roundId: rounds[latest]?.id,
    overall,
    thisRound: await countInSql(set, worth[set], rounds.slice(latest, latest + 1)),
    movement: Object.fromEntries(movement),
  };
}

function rulesOf({ exact, difference, outcome, bracket }: Worth): Rules {
  const matchScores = { exactScore: exact, goalDifference: difference, outcome };
  if (bracket === undefined) {
    return { matchScores };
  }
  const inRound = (kind: RoundKind) => bracket.find((round) => round.kind === kind) as RoundWorth;
  const reached = (kind: RoundKind) => ({
    exactMatch: inRound(kind).exact_match,
    rightRound: inRound(kind).right_round,
  });
  return {
    matchScores,
    bracket: {
      roundOf32: reached('round_of_32'),
      roundOf16: reached('round_of_16'),
      quarterFinals: reached('quarter_finals'),
      semiFinals: reached('semi_finals'),
      final: inRound('final').exact_match,
      champion: inRound('final').winner,
      thirdPlace: inRound('third_place').winner,
    },
  };
}

async function changePoints(worth: typeof points): Promise<void> {
  for (const set of sets) {
    const url = `/api/v1/pools/${pools.get(set)?.id}/rules`;
    expect((await ada('PUT', url, rulesOf(worth[set]))).statusCode).toBe(200);
  }
  await untilCounted(server.app);
}

async function compareAll(when: string, latest: number): Promise<void> {
  await untilCounted(server.app);
  for (const set of sets) {
    compared.push({
      when: `${set}, ${when}`,
      shown: await shownIn(set),
      counted: await countedBy(points, set, latest),
    });
  }
}

async function fillIn({ id: roundId, matches }: Round, isKnown = true): Promise<void> {
  const { ties } = drawBracket(tree, truth);
  await cup.save(
    ...matches.map(({ id, number, kickOff, homeOrigin, awayOrigin }) => ({
      matchId: id,
      roundId,
      number,
      kickOff,
      homeOrigin,
      awayOrigin,
      homeTeamId: isKnown ? (ties.get(id)?.home ?? null) : null,
      awayTeamId: isKnown ? (ties.get(id)?.away ?? null) : null,
    }))
  );
}

async function pickScores({ matches }: Round): Promise<void> {
  const rows = scoresOf.flatMap(({ memberIds, picks }) =>
    matches.flatMap(({ id: matchId }) => {
      const pick = picks.get(matchId);
      return pick === undefined
        ? []
        : memberIds.map((memberId) => ({
            memberId,
            matchId,
            homeGoals: pick[0],
            awayGoals: pick[1],
          }));
    })
  );
  await server.app.db.insert(scorePicks).values(rows);
}

async function play(round: Round, index: number): Promise<void> {
  if (isKnockout(round)) {
    await fillIn(round);
    await compareAll(`before round ${index + 1}`, index - 1);
  }
  await pickScores(round);
  for (const { id } of round.matches) {
    const [ninety, ending] = drawn.get(id) as Drawn;
    await saveResult(keeper, id, ninety, ending);
  }
  await compareAll(`after round ${index + 1}`, index);
}

async function ledger(): Promise<unknown[]> {
  return server.app.db
    .select({
      memberId: ledgerLines.memberId,
      matchId: ledgerLines.matchId,
      teamId: ledgerLines.teamId,
      rule: ledgerLines.rule,
      points: ledgerLines.points,
    })
    .from(ledgerLines)
    .orderBy(
      asc(ledgerLines.memberId),
      asc(ledgerLines.matchId),
      asc(ledgerLines.rule),
      asc(ledgerLines.teamId)
    );
}

async function rulesInLedger(): Promise<string[]> {
  const lines = await server.app.db
    .selectDistinct({ rule: ledgerLines.rule })
    .from(ledgerLines)
    .orderBy(asc(ledgerLines.rule));
  return lines.map(({ rule }) => rule);
}

beforeAll(async () => {
  keeper = await signIn(keeperEmail);
  ada = await signIn('ada@example.com', 'Ada');
  await planTournament();
  drawTournament();
  await everyoneGuesses();
  for (const [index, round] of rounds.entries()) {
    await play(round, index);
  }
});

describe('a whole tournament with made-up scores, played with each set of rules', () => {
  it('gives everyone the points, the place and the movement of a count in SQL, before and after every round', async () => {
    const endings = [...drawn.values()].map(([, ending]) => Object.keys(ending).join(' and '));
    expect(new Set(endings)).toEqual(new Set(['', 'extraTime', 'extraTime and shootOut']));
    expect(drawn.size).toBe(104);
    expect(compared).toHaveLength((rounds.length + rounds.filter(isKnockout).length) * sets.length);
    for (const { when, shown, counted } of compared) {
      expect(shown, when).toEqual(counted);
    }
    const moves = compared.map(({ shown }) => Object.values(shown.movement));
    const members = guesserCount + 1;
    expect(moves.slice(0, sets.length).flat()).toEqual(Array(members * sets.length).fill(null));
    expect(moves.slice(sets.length).flat()).not.toContain(null);
    expect(await rulesInLedger()).toEqual([
      'champion',
      'exact_match',
      'exact_score',
      'goal_difference',
      'outcome',
      'right_round',
      'third_place',
    ]);
  });

  it('gives 248 points to the perfect bracket, and less to every other one', async () => {
    const { overall } = await shownIn('classic');
    const best = overall.toSorted((one, other) => (other.bracket ?? 0) - (one.bracket ?? 0));

    expect(best[0]).toMatchObject({ name: perfect, bracket: 248 });
    expect(best[1]?.bracket).toBeLessThan(248);
  });

  it('changes nothing when every match and the season are counted once more', async () => {
    const { db } = server.app;
    const before = await db.select().from(ledgerLines).orderBy(asc(ledgerLines.id));

    for (const id of drawn.keys()) {
      expect(await scoreMatch(db, id)).toEqual({ pools: sets.length, changed: 0 });
    }
    expect(await scoreSeason(db, cup.season.id)).toEqual({ pools: sets.length, changed: 0 });

    expect(await db.select().from(ledgerLines).orderBy(asc(ledgerLines.id))).toEqual(before);
  });

  it('gives the same points in any order', async () => {
    const { db } = server.app;
    const before = await ledger();
    await db.delete(ledgerLines);

    for (const id of [...drawn.keys()].toReversed()) {
      await scoreMatch(db, id);
    }

    expect(await ledger()).toEqual(before);
  });

  it('gives everyone the points of other rules when an admin changes them, and the first ones when they come back', async () => {
    const before = await ledger();

    await changePoints(pointsLater);

    for (const set of sets) {
      expect(await shownIn(set), set).toEqual(await countedBy(pointsLater, set, rounds.length - 1));
    }
    await changePoints(points);
    expect(await ledger()).toEqual(before);
  });

  it('leaves nobody a point once every result is removed, and every team taken out of the knockout', async () => {
    for (const id of drawn.keys()) {
      expect((await keeper('DELETE', `/api/v1/matches/${id}/result`)).statusCode).toBe(204);
    }
    await untilCounted(server.app);
    expect(await rulesInLedger()).toEqual(['exact_match', 'right_round']);

    for (const round of rounds.filter(isKnockout)) {
      await fillIn(round, false);
    }
    await untilCounted(server.app);

    expect(await ledger()).toEqual([]);
  });
});
