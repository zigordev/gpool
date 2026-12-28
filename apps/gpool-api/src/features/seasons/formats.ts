import type { roundKinds, stageKinds } from '../../db/schema.ts';

export type StageKind = (typeof stageKinds)[number];
export type RoundKind = (typeof roundKinds)[number];

export interface GroupPlan {
  readonly name: string | null;
  readonly teamCount: number;
}

export interface RoundPlan {
  readonly kind: RoundKind;
  readonly matchCount: number;
}

export interface StagePlan {
  readonly kind: StageKind;
  readonly groups: readonly GroupPlan[];
  readonly rounds: readonly RoundPlan[];
}

export interface SeasonPlan {
  readonly teamCount: number;
  readonly stages: readonly StagePlan[];
}

export const tournamentSizes = [16, 24, 32, 48] as const;

export interface Tournament {
  readonly teams: (typeof tournamentSizes)[number];
  readonly thirdPlace: boolean;
}

const groupSize = 4;
const quarterFinals: RoundPlan = { kind: 'quarter_finals', matchCount: 4 };
const roundOf16: RoundPlan = { kind: 'round_of_16', matchCount: 8 };
const roundOf32: RoundPlan = { kind: 'round_of_32', matchCount: 16 };

const untilSemiFinals = {
  16: [quarterFinals],
  24: [roundOf16, quarterFinals],
  32: [roundOf16, quarterFinals],
  48: [roundOf32, roundOf16, quarterFinals],
} satisfies Record<Tournament['teams'], readonly RoundPlan[]>;

export function tournamentPlan({ teams, thirdPlace }: Tournament): SeasonPlan {
  return {
    teamCount: teams,
    stages: [
      {
        kind: 'table',
        groups: Array.from({ length: teams / groupSize }, (_, index) => ({
          name: String.fromCharCode('A'.charCodeAt(0) + index),
          teamCount: groupSize,
        })),
        rounds: Array.from({ length: groupSize - 1 }, () => ({
          kind: 'matchday' as const,
          matchCount: teams / 2,
        })),
      },
      {
        kind: 'knockout',
        groups: [],
        rounds: [
          ...untilSemiFinals[teams],
          { kind: 'semi_finals', matchCount: 2 },
          ...(thirdPlace ? [{ kind: 'third_place' as const, matchCount: 1 }] : []),
          { kind: 'final', matchCount: 1 },
        ],
      },
    ],
  };
}
