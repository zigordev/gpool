import { describe, expect, it } from 'vitest';
import { continental, cup, world } from '../../../test/trees.ts';
import { type Tournament, tournamentPlan } from './formats.ts';
import { flawsInTree, type Tree } from './tree.ts';

type Lines = Readonly<Record<string, readonly string[]>>;

function treeOf(lines: Lines, tournament: Tournament): Tree {
  const { stages } = tournamentPlan(tournament);
  return {
    groups: stages.flatMap(({ groups }) => groups),
    rounds: stages
      .filter(({ kind }) => kind === 'knockout')
      .flatMap(({ rounds }) => rounds.map((round) => ({ ...round, id: round.kind }))),
    matches: Object.entries(lines).flatMap(([roundId, matches]) =>
      matches.map((line, at) => {
        const [number, ...origins] = line.split(' ').map((part) => (part === '?' ? null : part));
        const [homeOrigin = null, awayOrigin = null] = origins;
        return {
          id: `${roundId} ${at + 1}`,
          roundId,
          number: number === null ? null : Number(number),
          homeOrigin,
          awayOrigin,
        };
      })
    ),
  };
}

function flaws(lines: Lines, tournament: Tournament = { teams: 16, thirdPlace: true }): string[] {
  return flawsInTree(treeOf(lines, tournament)).map(({ code, roundId, matchId, origin }) =>
    [code, matchId ?? roundId, origin].filter((part) => part !== null).join(', ')
  );
}

describe("a tournament's tree", () => {
  it('is whole when every match says where its teams come from', () => {
    expect(flaws(cup)).toEqual([]);
    expect(flaws(continental, { teams: 24, thirdPlace: false })).toEqual([]);
    expect(flaws(world, { teams: 48, thirdPlace: true })).toEqual([]);
  });

  it('is whole when the first round of a competition without groups is drawn', () => {
    const { rounds, matches } = treeOf(
      { ...cup, quarter_finals: ['25', '26', '27', '28'] },
      { teams: 16, thirdPlace: true }
    );

    expect(flawsInTree({ groups: [], rounds, matches })).toEqual([]);
    expect(flawsInTree({ groups: [{ name: null, teamCount: 8 }], rounds, matches })).toEqual([]);
  });

  it('lacks matches', () => {
    expect(flaws({})).toEqual([
      'matches_missing, quarter_finals',
      'matches_missing, semi_finals',
      'matches_missing, third_place',
      'matches_missing, final',
    ]);
    expect(flaws({ ...cup, quarter_finals: cup.quarter_finals.slice(1) })).toEqual([
      'matches_missing, quarter_finals',
    ]);
  });

  it('lacks a number, but for the last matches, whose winners go no further', () => {
    expect(
      flaws({
        ...cup,
        quarter_finals: ['? 1A 2B', ...cup.quarter_finals.slice(1)],
        third_place: ['? L29 L30'],
        final: ['? W29 W30'],
      })
    ).toEqual(['number_missing, quarter_finals 1']);
  });

  it('names both matches that share a number', () => {
    expect(
      flaws({ ...cup, quarter_finals: ['25 1A 2B', '25 1C 2D', '27 1B 2A', '28 1D 2C'] })
    ).toEqual([
      'number_twice, quarter_finals 1',
      'number_twice, quarter_finals 2',
      'origin_unknown, semi_finals 2, W26',
    ]);
  });

  it('names a match once that does not say where its teams come from', () => {
    expect(
      flaws({
        ...cup,
        quarter_finals: ['25 1A ?', '26 ? ?', '27 1B 2A', '28 1D 2C'],
        final: ['32 W29 ?'],
      })
    ).toEqual([
      'origin_missing, quarter_finals 1',
      'origin_missing, quarter_finals 2',
      'origin_missing, final 1',
    ]);
  });

  it.each([
    ['a group that is not there', 'quarter_finals', '25 1E 2B', '1E'],
    ['a place that no team of the group takes', 'quarter_finals', '25 5A 2B', '5A'],
    ['several groups, one of them unknown', 'quarter_finals', '25 1A 3BCX', '3BCX'],
    ['a match that is not there', 'semi_finals', '29 W25 W99', 'W99'],
    ['a match of the same round', 'semi_finals', '29 W25 W30', 'W30'],
    ['the loser of a match that has a winner to send', 'semi_finals', '29 W25 L27', 'L27'],
    ['the winner of a match for the third place', 'third_place', '31 W29 L30', 'W29'],
  ])('names a side that comes from %s', (_, roundId, line, origin) => {
    const lines: Lines = cup;

    expect(flaws({ ...cup, [roundId]: [line, ...(lines[roundId] ?? []).slice(1)] })).toEqual([
      `origin_unknown, ${roundId} 1, ${origin}`,
    ]);
  });

  it('leaves the later rounds alone while an earlier one is not complete', () => {
    expect(flaws({ ...cup, quarter_finals: [] })).toEqual(['matches_missing, quarter_finals']);
    expect(flaws({ ...cup, semi_finals: ['? W25 W27', '? W26 W28'] })).toEqual([
      'number_missing, semi_finals 1',
      'number_missing, semi_finals 2',
    ]);
  });

  it('names both sides that come from one place', () => {
    expect(flaws({ ...cup, semi_finals: ['29 W25 W27', '30 W25 W28'] })).toEqual([
      'origin_twice, semi_finals 1, W25',
      'origin_twice, semi_finals 2, W25',
    ]);
  });

  it('lets the third of several groups stand twice', () => {
    const lines = continental.round_of_16.map((line) => line.replace('3DEF', '3ADEF'));

    expect(flaws({ ...continental, round_of_16: lines }, { teams: 24, thirdPlace: false })).toEqual(
      []
    );
  });

  it('names a place of a group that goes to no match', () => {
    expect(
      flaws({ ...cup, quarter_finals: ['25 4A 2B', '26 1C 2D', '27 1B 3A', '28 1D 2C'] })
    ).toEqual(['goes_nowhere, quarter_finals, 1A', 'goes_nowhere, quarter_finals, 2A']);
  });

  it('names a winner that goes to no match', () => {
    expect(flaws({ ...cup, semi_finals: ['29 W25 W27', '30 W26 3D'] })).toEqual([
      'goes_nowhere, quarter_finals 4, W28',
    ]);
  });
});
