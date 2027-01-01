import { expect } from 'vitest';
import type { Match } from '../src/features/matches/schemas.ts';
import type { Pool } from '../src/features/pools/schemas.ts';
import type { RoundKind } from '../src/features/seasons/formats.ts';
import { addCupWith, addMatch, type Cup, hoursAgo, inHours } from './cup.ts';
import type { Call } from './signed-in.ts';

const groups = {
  A: ['Spain', 'Croatia', 'Italy', 'Albania'],
  B: ['Germany', 'Scotland', 'Hungary', 'Switzerland'],
  C: ['Norway', 'Ireland', 'Wales', 'Finland'],
  D: ['Portugal', 'Greece', 'Iceland', 'Malta'],
} as const;

export type GroupName = keyof typeof groups;
export type BracketTeam = (typeof groups)[GroupName][number];
export type BracketCup = Cup<BracketTeam>;
export type Order = readonly (BracketTeam | null)[];

export interface Prediction {
  readonly orders?: Readonly<Partial<Record<GroupName, Order>>>;
  readonly winners?: Readonly<Record<number, BracketTeam>>;
}

const knockout: readonly (readonly [RoundKind, number, string, string])[] = [
  ['quarter_finals', 25, '1A', '2B'],
  ['quarter_finals', 26, '1C', '2D'],
  ['quarter_finals', 27, '1B', '2A'],
  ['quarter_finals', 28, '1D', '2C'],
  ['semi_finals', 29, 'W25', 'W26'],
  ['semi_finals', 30, 'W27', 'W28'],
  ['third_place', 31, 'L29', 'L30'],
  ['final', 32, 'W29', 'W30'],
];

export function addBracketCup(keeper: Call, name = '2028'): Promise<BracketCup> {
  return addCupWith(keeper, { name, size: 16, groups });
}

export function addKnockout(cup: BracketCup, fromHours = 600): Promise<Match[]> {
  return cup.save(
    ...knockout.map(([kind, number, homeOrigin, awayOrigin], at) => ({
      ...cup.planned(cup.round(kind), [null, null], inHours(fromHours + 24 * at)),
      number,
      homeOrigin,
      awayOrigin,
    }))
  );
}

export function groupIn({ season }: BracketCup, name: GroupName): string {
  const all = season.stages.flatMap((stage) => stage.groups);
  return all.find((group) => group.name === name)?.id as string;
}

export function putOrder(
  person: Call,
  { id }: Pick<Pool, 'id'>,
  groupId: string,
  pick: unknown
): ReturnType<Call> {
  return person('PUT', `/api/v1/pools/${id}/group-picks/${groupId}`, pick);
}

export function putWinner(
  person: Call,
  { id }: Pick<Pool, 'id'>,
  matchId: string,
  teamId: string
): ReturnType<Call> {
  return person('PUT', `/api/v1/pools/${id}/winner-picks/${matchId}`, { teamId });
}

export async function startBracketCup(keeper: Call, name?: string) {
  const cup = await addBracketCup(keeper, name);
  const opener = await addMatch(cup, inHours(500));
  const knockout = await addKnockout(cup);
  const match = (number: number) => knockout.find((one) => one.number === number) as Match;

  async function change({ id }: Pick<Match, 'id'>, values: object): Promise<void> {
    expect((await keeper('PATCH', `/api/v1/matches/${id}`, values)).statusCode).toBe(200);
  }

  return {
    cup,
    opener,
    match,
    numberOf: (matchId: string) => knockout.find(({ id }) => id === matchId)?.number,
    change,
    startAt: (kickOff: string) => change(opener, { kickOff }),
    async predict(person: Call, pool: Pick<Pool, 'id'>, { orders, winners }: Prediction) {
      const answers = [];
      for (const [name, order] of Object.entries(orders ?? {})) {
        const teamIds = order.map((team) => team && cup.team(team).id);
        const pick = { teamIds, wildCard: false };
        answers.push(await putOrder(person, pool, groupIn(cup, name as GroupName), pick));
      }
      for (const [number, team] of Object.entries(winners ?? {})) {
        answers.push(await putWinner(person, pool, match(Number(number)).id, cup.team(team).id));
      }
      expect(answers.filter(({ statusCode }) => statusCode !== 200)).toEqual([]);
    },
    async meet(
      number: number,
      [home, away]: readonly [BracketTeam | null, BracketTeam | null],
      kickOff = hoursAgo(3)
    ): Promise<string> {
      const met = match(number);
      await change(met, {
        homeTeamId: home && cup.team(home).id,
        awayTeamId: away && cup.team(away).id,
        kickOff,
      });
      return met.id;
    },
  };
}

export type StartedCup = Awaited<ReturnType<typeof startBracketCup>>;
