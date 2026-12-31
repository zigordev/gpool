import { describe, expect, it } from 'vitest';
import { familyRounds, officeRounds, roundsDueTogether } from '../../test/picks.ts';
import type { PoolRound } from './pools.ts';
import {
  bracketPath,
  chooseRound,
  duePicks,
  matchesPage,
  pathAt,
  pathsAround,
  pathTo,
  picksPage,
  placeIn,
  type RoundsPage,
  standingPage,
} from './round-choice.ts';

const shortId = 'k7qp4dxm';

function inOrder(rounds: readonly PoolRound[], ...now: Partial<PoolRound>[]): PoolRound[] {
  return rounds.map((round, index) => ({ ...round, ...now[index] }));
}

function pathsOn(page: RoundsPage, rounds: readonly PoolRound[], place?: number) {
  const { round, before, after } = chooseRound(page, { shortId, rounds }, place);
  return { shown: round && rounds.indexOf(round) + 1, before: before?.path, after: after?.path };
}

describe('the round in the address', () => {
  it('is its place among the rounds, and nothing else counts', () => {
    expect(pathAt(picksPage, undefined)).toBe('/picks');
    expect(pathAt(picksPage, 3)).toBe('/picks?round=3');
    expect(pathAt(matchesPage, 1)).toBe('/matches?round=1');
    expect(placeIn('3')).toBe(3);
    expect(placeIn('99')).toBe(99);
    for (const other of [undefined, '', '0', '03', '100', '-1', '1.5', 'three', ['3', '4']]) {
      expect(placeIn(other)).toBeUndefined();
    }
  });

  it('is left out for the round that the page opens on, and for one that is gone', () => {
    const rounds = inOrder(officeRounds, { nearest: true }, { nearest: false });
    const [first, second, third] = rounds as [PoolRound, PoolRound, PoolRound];

    expect(pathTo(matchesPage, { shortId, rounds }, first)).toBe('/p/k7qp4dxm/matches');
    expect(pathTo(picksPage, { shortId, rounds }, first)).toBe('/p/k7qp4dxm/picks?round=1');
    expect(pathTo(matchesPage, { shortId, rounds }, second)).toBe('/p/k7qp4dxm/matches?round=2');
    expect(pathTo(picksPage, { shortId, rounds }, second)).toBe('/p/k7qp4dxm/picks');
    expect(pathTo(picksPage, { shortId, rounds }, { id: third.id })).toBe(
      '/p/k7qp4dxm/picks?round=3'
    );
    expect(pathTo(matchesPage, { shortId, rounds }, { id: 'gone' })).toBe('/p/k7qp4dxm/matches');
  });
});

describe('the address of the bracket', () => {
  it('names the step, and leaves out the first one', () => {
    expect(bracketPath(shortId)).toBe('/p/k7qp4dxm/picks/bracket');
    expect(bracketPath(shortId, 1)).toBe('/p/k7qp4dxm/picks/bracket');
    expect(bracketPath(shortId, 2)).toBe('/p/k7qp4dxm/picks/bracket?round=2');
  });
});

describe('the round on the page Picks', () => {
  it('is the current one without a place, with the way to the next one that takes picks', () => {
    expect(pathsOn(picksPage, officeRounds)).toEqual({
      shown: 2,
      before: undefined,
      after: '/p/k7qp4dxm/picks?round=3',
    });
    const { after } = chooseRound(picksPage, { shortId, rounds: officeRounds }, undefined);
    expect(after?.round).toBe(officeRounds[2]);
  });

  it('is the one asked for, with the way back to the current one', () => {
    expect(pathsOn(picksPage, officeRounds, 3)).toEqual({
      shown: 3,
      before: '/p/k7qp4dxm/picks',
      after: undefined,
    });
    expect(pathsOn(picksPage, officeRounds, 7)).toEqual({
      shown: 7,
      before: '/p/k7qp4dxm/picks?round=3',
      after: undefined,
    });
    expect(pathsOn(picksPage, officeRounds, 1)).toEqual({
      shown: 1,
      before: undefined,
      after: '/p/k7qp4dxm/picks',
    });
  });

  it('is the current one for a place that is not there, and none while no match is open', () => {
    expect(pathsOn(picksPage, officeRounds, 8).shown).toBe(2);
    expect(pathsOn(picksPage, familyRounds)).toEqual({
      shown: undefined,
      before: undefined,
      after: undefined,
    });
    expect(pathsOn(picksPage, familyRounds, 1).shown).toBe(1);
  });
});

describe('the round that the address names', () => {
  it('is known apart from the one on show, which can be there without being named', () => {
    const at = (place?: number) => chooseRound(picksPage, { shortId, rounds: officeRounds }, place);

    expect(at(3)).toMatchObject({ round: officeRounds[2], named: officeRounds[2] });
    for (const place of [undefined, 8]) {
      expect(at(place)).toMatchObject({ round: officeRounds[1], named: undefined });
    }
  });
});

describe('the round on the page Matches', () => {
  it('is the nearest one, with the way to the rounds before and after it, also the played ones', () => {
    expect(pathsOn(matchesPage, officeRounds)).toEqual({
      shown: 2,
      before: '/p/k7qp4dxm/matches?round=1',
      after: '/p/k7qp4dxm/matches?round=3',
    });
    expect(pathsOn(matchesPage, familyRounds)).toEqual({
      shown: 2,
      before: '/p/k7qp4dxm/matches?round=1',
      after: undefined,
    });
  });

  it('is the same one on the page of a person, at their own address', () => {
    expect(pathsOn(standingPage('ben'), officeRounds)).toEqual({
      shown: 2,
      before: '/p/k7qp4dxm/standings/ben?round=1',
      after: '/p/k7qp4dxm/standings/ben?round=3',
    });
    expect(pathsOn(standingPage('ben'), officeRounds, 1).after).toBe('/p/k7qp4dxm/standings/ben');
  });

  it('leads past a round whose teams are all unknown', () => {
    const [semiFinals, final] = [officeRounds[4], officeRounds[6]] as [PoolRound, PoolRound];
    expect([semiFinals.kind, final.kind]).toEqual(['semi_finals', 'final']);

    expect(pathsOn(matchesPage, officeRounds, 3)).toEqual({
      shown: 3,
      before: '/p/k7qp4dxm/matches',
      after: '/p/k7qp4dxm/matches?round=5',
    });
    expect(pathsOn(matchesPage, officeRounds, 5).after).toBe('/p/k7qp4dxm/matches?round=7');
  });

  it('is none in a competition without a match', () => {
    const rounds = familyRounds.map((round) => ({ ...round, nearest: false, knownMatches: 0 }));

    expect(pathsOn(matchesPage, rounds)).toEqual({
      shown: undefined,
      before: undefined,
      after: undefined,
    });
  });
});

describe('the picks that are due', () => {
  it('are those of the rounds that lock next, and of no round that is complete', () => {
    const [, second, third] = roundsDueTogether;

    expect(duePicks(officeRounds)).toEqual([officeRounds[1]]);
    expect(duePicks(roundsDueTogether)).toEqual([second, third]);
    expect(duePicks(inOrder(roundsDueTogether, {}, { missingPicks: 0 }))).toEqual([third]);
    expect(duePicks(familyRounds)).toEqual([]);
  });
});

describe('the ways to the rounds around the one on show', () => {
  it('have the name of the round that they lead to, and are left out where there is none', () => {
    const nameOf = ({ position }: PoolRound) => `Matchday ${position}`;
    const around = (place: number) =>
      pathsAround(chooseRound(matchesPage, { shortId, rounds: officeRounds }, place), nameOf);

    expect(around(1)).toEqual({
      before: undefined,
      after: { name: 'Matchday 2', path: '/p/k7qp4dxm/matches' },
    });
    expect(around(2)).toEqual({
      before: { name: 'Matchday 1', path: '/p/k7qp4dxm/matches?round=1' },
      after: { name: 'Matchday 3', path: '/p/k7qp4dxm/matches?round=3' },
    });
  });
});
