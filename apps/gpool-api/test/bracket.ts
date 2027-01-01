import type { Match } from '../src/features/matches/schemas.ts';
import type { Pool } from '../src/features/pools/schemas.ts';
import type { RoundKind } from '../src/features/seasons/formats.ts';
import { addCupWith, type Cup, inHours } from './cup.ts';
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
