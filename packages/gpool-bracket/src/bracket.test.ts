import { describe, expect, it } from 'vitest';
import {
  type BracketPicks,
  countPicks,
  drawBracket,
  type GroupPick,
  openPlaces,
  type TournamentTree,
  type TreeMatch,
} from './bracket.ts';

function match(number: number, homeOrigin: string, awayOrigin: string): TreeMatch {
  return {
    id: `m${number}`,
    number,
    homeOrigin,
    awayOrigin,
    homeTeamId: null,
    awayTeamId: null,
  };
}

const letters = [...'ABCDEF'];
const euro: TournamentTree = {
  groups: letters.map((name) => ({
    id: `group ${name}`,
    name,
    teamIds: [1, 2, 3, 4].map((at) => `${name}${at}`),
  })),
  matches: [
    match(37, '1A', '2C'),
    match(38, '2A', '2B'),
    match(39, '1B', '3ADEF'),
    match(40, '1C', '3DEF'),
    match(41, '1F', '3ABC'),
    match(42, '2D', '2E'),
    match(43, '1D', '2F'),
    match(44, '1E', '3ABCD'),
    match(45, 'W39', 'W37'),
    match(46, 'W41', 'W42'),
    match(47, 'W43', 'W44'),
    match(48, 'W40', 'W38'),
    match(49, 'W45', 'W46'),
    match(50, 'W47', 'W48'),
    match(51, 'L49', 'L50'),
    match(52, 'W49', 'W50'),
  ],
};

type GroupEntry = readonly [string, GroupPick];

function inOrder(name: string, places = [1, 2, 3, 4], wildCard = false): GroupEntry {
  const teamIds = places.map((place) => (place === 0 ? null : `${name}${place}`));
  return [`group ${name}`, { teamIds, wildCard }];
}

function picked(
  groups: readonly GroupEntry[],
  winners: Readonly<Record<string, string>> = {}
): BracketPicks {
  return { groups: new Map(groups), winners: new Map(Object.entries(winners)) };
}

const everyGroup = letters.map((name) => inOrder(name, undefined, 'ABCD'.includes(name)));
const champions = {
  m37: 'A1',
  m38: 'A2',
  m39: 'B1',
  m40: 'C1',
  m41: 'F1',
  m42: 'D2',
  m43: 'D1',
  m44: 'E1',
  m45: 'A1',
  m46: 'F1',
  m47: 'D1',
  m48: 'C1',
  m49: 'A1',
  m50: 'C1',
  m51: 'D1',
  m52: 'A1',
};

function tiesIn(tree: TournamentTree, picks: BracketPicks): Record<string, string> {
  const { ties } = drawBracket(tree, picks);
  return Object.fromEntries(
    [...ties].map(([id, { home, away, winner }]) => [
      id,
      [home, away]
        .map((team) => (team === null ? '-' : team === winner ? `${team}*` : team))
        .join(' '),
    ])
  );
}

describe('a bracket', () => {
  it('starts empty, and says how much there is to pick', () => {
    const bracket = drawBracket(euro, picked([]));
    expect([...bracket.orders.values()]).toEqual(letters.map(() => [null, null, null, null]));
    expect(bracket.wildCards).toEqual({ place: 3, count: 4, groupIds: [] });
    expect(new Set([...bracket.ties.values()].map(({ home, away }) => home ?? away))).toEqual(
      new Set([null])
    );
    expect(countPicks(bracket)).toEqual({ needed: 18 + 4 + 16, missing: 18 + 4 + 16 });
  });

  it('takes the teams from the groups to the final', () => {
    const picks = picked(everyGroup, champions);
    expect(tiesIn(euro, picks)).toEqual({
      m37: 'A1* C2',
      m38: 'A2* B2',
      m39: 'B1* A3',
      m40: 'C1* D3',
      m41: 'F1* C3',
      m42: 'D2* E2',
      m43: 'D1* F2',
      m44: 'E1* B3',
      m45: 'B1 A1*',
      m46: 'F1* D2',
      m47: 'D1* E1',
      m48: 'C1* A2',
      m49: 'A1* F1',
      m50: 'D1 C1*',
      m51: 'F1 D1*',
      m52: 'A1* C1',
    });
    expect(countPicks(drawBracket(euro, picks))).toEqual({ needed: 38, missing: 0 });
  });

  it('leaves a side open until its group, its match or the wild cards are picked', () => {
    const picks = picked(
      [
        inOrder('A', [1, 0, 3, 0], true),
        inOrder('B', undefined, true),
        inOrder('C', undefined, true),
      ],
      { m37: 'A1', m45: 'A1' }
    );
    expect(tiesIn(euro, picks)).toMatchObject({
      m37: 'A1* C2',
      m38: '- B2',
      m39: 'B1 -',
      m45: '- A1*',
      m49: 'A1 -',
      m51: '- -',
    });
    expect(countPicks(drawBracket(euro, picks))).toEqual({
      needed: 38,
      missing: 1 + 9 + 1 + 14,
    });
  });

  it('counts no winner that does not stand in its match any more', () => {
    const others = everyGroup.filter(([id]) => id !== 'group A');
    const bracket = drawBracket(
      euro,
      picked([inOrder('A', [4, 1, 2, 3], true), ...others], champions)
    );
    expect(bracket.ties.get('m37')).toEqual({ home: 'A4', away: 'C2', winner: null });
    expect(bracket.ties.get('m38')).toEqual({ home: 'A1', away: 'B2', winner: null });
    expect(bracket.ties.get('m45')).toEqual({ home: 'B1', away: null, winner: null });
    expect([...bracket.ties].filter(([, { winner }]) => winner === null).map(([id]) => id)).toEqual(
      ['m37', 'm38', 'm45', 'm49', 'm52']
    );
    expect(countPicks(bracket).missing).toBe(5);
  });

  it('forgets a team that left the group, and one that is named twice', () => {
    const { orders } = drawBracket(
      euro,
      picked([['group A', { teamIds: ['A2', 'B1', 'A2', 'A1', 'A3'], wildCard: false }]])
    );
    expect(orders.get('group A')).toEqual(['A2', null, null, 'A1']);
  });

  it('places nobody while too many wild cards are chosen', () => {
    const bracket = drawBracket(
      euro,
      picked(letters.map((name) => inOrder(name, undefined, name !== 'F')))
    );
    expect(bracket.wildCards?.groupIds).toHaveLength(5);
    expect(bracket.ties.get('m44')).toEqual({ home: 'E1', away: null, winner: null });
    expect(countPicks(bracket).missing).toBe(1 + 16);
  });

  it('starts from the teams of the first matches when there are no groups', () => {
    const drawn: TournamentTree = {
      groups: [],
      matches: [
        {
          ...match(1, '', ''),
          homeOrigin: null,
          awayOrigin: null,
          homeTeamId: 'x',
          awayTeamId: 'y',
        },
        {
          ...match(2, '', ''),
          homeOrigin: null,
          awayOrigin: null,
          homeTeamId: 'z',
          awayTeamId: null,
        },
        { ...match(3, 'W1', 'W2'), number: null },
      ],
    };
    const picks = picked([], { m1: 'y', m2: 'z', m3: 'y' });
    expect(tiesIn(drawn, picks)).toEqual({ m1: 'x y*', m2: 'z* -', m3: 'y* z' });
    expect(drawBracket(drawn, picks).wildCards).toBeNull();
    expect(countPicks(drawBracket(drawn, picks))).toEqual({ needed: 3, missing: 0 });
  });

  it('asks for the winner of a match that no list has', () => {
    const { ties } = drawBracket({ groups: [], matches: [match(3, 'W1', 'L2')] }, picked([]));
    expect(ties.get('m3')).toEqual({ home: null, away: null, winner: null });
  });
});

describe('the places that are open in a group', () => {
  it.each([
    [[null, null, null, null], 3],
    [['a', null, null, null], 2],
    [['a', 'b', null, null], 1],
    [[null, 'b', 'c', 'd'], 1],
    [['a', 'b', 'c', 'd'], 0],
    [[], 0],
  ])('in %j are %i, because the last one follows by itself', (order, open) => {
    expect(openPlaces(order)).toBe(open);
  });
});
