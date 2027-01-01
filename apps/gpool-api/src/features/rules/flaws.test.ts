import { describe, expect, it } from 'vitest';
import { type RoundKind, tournamentPlan, tournamentSizes } from '../seasons/formats.ts';
import { flawsOf } from './flaws.ts';
import { readyMade } from './ready-made.ts';
import type { BracketPoints, Rules } from './schemas.ts';

type Points = readonly [exactScore: number, goalDifference: number, outcome: number];

const rounds: readonly RoundKind[] = ['quarter_finals', 'semi_finals', 'third_place', 'final'];
const matchScores: Rules['matchScores'] = { exactScore: 3, goalDifference: 0, outcome: 1 };
const nothing = { exactMatch: 0, rightRound: 0 };
const emptyBracket: BracketPoints = {
  roundOf32: nothing,
  roundOf16: nothing,
  quarterFinals: nothing,
  semiFinals: nothing,
  final: 0,
  champion: 0,
  thirdPlace: 0,
};

function named(flaws: ReturnType<typeof flawsOf>): string[] {
  return flaws.map(({ pointer, code }) => `${pointer} ${code}`);
}

function flawsIn([exactScore, goalDifference, outcome]: Points): string[] {
  return named(flawsOf({ matchScores: { exactScore, goalDifference, outcome } }, rounds));
}

function flawsWith(points: Partial<BracketPoints>, knockout = rounds): string[] {
  return named(flawsOf({ matchScores, bracket: { ...emptyBracket, ...points } }, knockout));
}

const exactScore = '/matchScores/exactScore less_than_easier';
const goalDifference = '/matchScores/goalDifference less_than_easier';

describe('the rules that a pool can play by', () => {
  it.each<Points>([
    [5, 3, 2],
    [5, 5, 5],
    [0, 0, 1],
    [1, 0, 0],
    [0, 3, 0],
    [0, 3, 1],
    [3, 0, 3],
  ])('give %d, %d and %d points', (...points) => {
    expect(flawsIn(points)).toEqual([]);
  });

  it.each<Partial<BracketPoints>>([
    { champion: 10 },
    { thirdPlace: 1 },
    { final: 4 },
    { quarterFinals: { exactMatch: 0, rightRound: 3 } },
    { semiFinals: { exactMatch: 3, rightRound: 3 } },
    { semiFinals: { exactMatch: 3, rightRound: 0 } },
  ])('give a bracket %j', (points) => {
    expect(flawsWith(points)).toEqual([]);
  });

  it('are those of every ready-made set, in every tournament', () => {
    for (const teams of tournamentSizes) {
      for (const thirdPlace of [true, false]) {
        const knockout = tournamentPlan({ teams, thirdPlace }).stages[1]?.rounds ?? [];
        const kinds = knockout.map(({ kind }) => kind);

        expect(kinds.length).toBeGreaterThan(2);
        expect(Object.values(readyMade).flatMap((rules) => flawsOf(rules, kinds))).toEqual([]);
      }
    }
  });
});

describe('the rules that no pool can play by', () => {
  it.each<readonly [Points, readonly string[]]>([
    [[0, 0, 0], ['/matchScores nothing_given']],
    [[3, 0, 5], [exactScore]],
    [[3, 5, 1], [exactScore]],
    [[5, 1, 2], [goalDifference]],
    [[0, 1, 2], [goalDifference]],
    [
      [2, 1, 3],
      [exactScore, goalDifference],
    ],
  ])('%j', (points, flaws) => {
    expect(flawsIn(points)).toEqual(flaws);
  });

  it.each<readonly [Partial<BracketPoints>, readonly string[]]>([
    [{}, ['/bracket nothing_given']],
    [{ roundOf16: { exactMatch: 4, rightRound: 2 } }, ['/bracket nothing_given']],
    [
      {
        roundOf32: { exactMatch: 1, rightRound: 2 },
        roundOf16: { exactMatch: 1, rightRound: 2 },
        quarterFinals: { exactMatch: 1, rightRound: 2 },
        semiFinals: { exactMatch: 1, rightRound: 2 },
      },
      [
        '/bracket/roundOf32/exactMatch less_than_easier',
        '/bracket/roundOf16/exactMatch less_than_easier',
        '/bracket/quarterFinals/exactMatch less_than_easier',
        '/bracket/semiFinals/exactMatch less_than_easier',
      ],
    ],
  ])('with a bracket %j', (points, flaws) => {
    expect(flawsWith(points)).toEqual(flaws);
  });

  it('with points for a match for third place that the season does not play', () => {
    expect(flawsWith({ thirdPlace: 5 }, ['semi_finals', 'final'])).toEqual([
      '/bracket nothing_given',
    ]);
  });

  it('with a bracket for a season in which nobody is knocked out', () => {
    expect(flawsWith({ champion: 10 }, [])).toEqual(['/bracket not_in_season']);
  });

  it('with a flaw in each game', () => {
    const rules = {
      matchScores: { exactScore: 0, goalDifference: 0, outcome: 0 },
      bracket: emptyBracket,
    };

    expect(named(flawsOf(rules, rounds))).toEqual([
      '/matchScores nothing_given',
      '/bracket nothing_given',
    ]);
  });
});
