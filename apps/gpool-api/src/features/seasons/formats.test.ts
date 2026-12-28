import { describe, expect, it } from 'vitest';
import { type SeasonPlan, type Tournament, tournamentPlan } from './formats.ts';

function matchesOf(plan: SeasonPlan): number {
  return plan.stages
    .flatMap((stage) => stage.rounds)
    .reduce((total, round) => total + round.matchCount, 0);
}

function roundsOf(tournament: Tournament): string[] {
  return tournamentPlan(tournament).stages.flatMap((stage) =>
    stage.rounds.map((round) => round.kind)
  );
}

describe('the ready-made formats', () => {
  it.each([
    [{ teams: 16, thirdPlace: false }, 4, 31],
    [{ teams: 16, thirdPlace: true }, 4, 32],
    [{ teams: 24, thirdPlace: false }, 6, 51],
    [{ teams: 32, thirdPlace: true }, 8, 64],
    [{ teams: 48, thirdPlace: true }, 12, 104],
  ] as const)('make of %o %i groups of four and %i matches', (tournament, groups, matches) => {
    const plan = tournamentPlan(tournament);

    expect(plan.teamCount).toBe(tournament.teams);
    expect(plan.stages.map((stage) => stage.kind)).toEqual(['table', 'knockout']);
    expect(plan.stages[0]?.groups).toHaveLength(groups);
    expect(plan.stages[0]?.groups.every((group) => group.teamCount === 4)).toBe(true);
    expect(matchesOf(plan)).toBe(matches);
  });

  it('name the groups by their letters', () => {
    expect(
      tournamentPlan({ teams: 48, thirdPlace: true }).stages[0]?.groups.map((group) => group.name)
    ).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L']);
  });

  it('go from three matchdays to the final, by way of the rounds that the size needs', () => {
    const groupStage = ['matchday', 'matchday', 'matchday'];

    expect(roundsOf({ teams: 16, thirdPlace: false })).toEqual([
      ...groupStage,
      'quarter_finals',
      'semi_finals',
      'final',
    ]);
    expect(roundsOf({ teams: 32, thirdPlace: true })).toEqual([
      ...groupStage,
      'round_of_16',
      'quarter_finals',
      'semi_finals',
      'third_place',
      'final',
    ]);
    expect(roundsOf({ teams: 48, thirdPlace: true })).toEqual([
      ...groupStage,
      'round_of_32',
      'round_of_16',
      'quarter_finals',
      'semi_finals',
      'third_place',
      'final',
    ]);
  });
});
