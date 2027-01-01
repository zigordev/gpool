import type { Tie } from 'gpool-bracket';
import { describe, expect, it } from 'vitest';
import type { BracketPoints } from '../rules/schemas.ts';
import { bracketLines, type KnockoutMatch, type KnockoutRound } from './bracket-lines.ts';

type Teams = readonly [home: string | null, away: string | null, winner?: string | null];

const points: BracketPoints = {
  roundOf32: { exactMatch: 2, rightRound: 1 },
  roundOf16: { exactMatch: 4, rightRound: 2 },
  quarterFinals: { exactMatch: 6, rightRound: 3 },
  semiFinals: { exactMatch: 8, rightRound: 4 },
  final: 10,
  champion: 15,
  thirdPlace: 5,
};

const expected: Readonly<Record<string, Teams>> = {
  first: ['Spain', 'Italy', 'Spain'],
  second: ['Germany', 'Norway', 'Germany'],
  third: ['Italy', 'Norway', 'Italy'],
  final: ['Spain', 'Germany', 'Spain'],
};

const signs: Readonly<Record<string, readonly [string, string]>> = {
  first: ['W1', 'W2'],
  second: ['W3', 'W4'],
  third: ['L5', 'L6'],
  final: ['W5', 'W6'],
};

function tiesOf(picked: Readonly<Record<string, Teams>>): Map<string, Tie> {
  return new Map(
    Object.entries(picked).map(([id, [home, away, winner = null]]) => [id, { home, away, winner }])
  );
}

function match(id: string, [homeTeamId, awayTeamId, winnerId = null]: Teams): KnockoutMatch {
  const [homeOrigin, awayOrigin] = signs[id] as [string, string];
  return { id, homeOrigin, awayOrigin, homeTeamId, awayTeamId, winnerId };
}

function earned(
  rounds: readonly KnockoutRound[],
  { picked = expected, worth = points } = {}
): string[] {
  return bracketLines({ ties: tiesOf(picked) }, rounds, worth).map(
    (line) => `${line.teamId} in ${line.matchId}: ${line.points} for ${line.rule}`
  );
}

function semiFinals(first: Teams, second: Teams): KnockoutRound {
  return { kind: 'semi_finals', matches: [match('first', first), match('second', second)] };
}

describe('a team that reaches a round', () => {
  it('earns the points of its own match, on either side of it', () => {
    expect(earned([semiFinals(['Italy', 'Spain'], ['Germany', 'Norway'])])).toEqual([
      'Italy in first: 8 for exact_match',
      'Spain in first: 8 for exact_match',
      'Germany in second: 8 for exact_match',
      'Norway in second: 8 for exact_match',
    ]);
  });

  it('earns less in another match of the round, where it really plays', () => {
    expect(earned([semiFinals(['Norway', 'Italy'], ['Spain', 'Wales'])])).toEqual([
      'Norway in first: 4 for right_round',
      'Italy in first: 8 for exact_match',
      'Spain in second: 4 for right_round',
    ]);
  });

  it('earns nothing in a round where the bracket does not have it', () => {
    const final: KnockoutRound = { kind: 'final', matches: [match('final', ['Italy', 'Germany'])] };

    expect(earned([final])).toEqual(['Germany in final: 10 for exact_match']);
  });

  it('earns nothing while its place is empty, in the season or in the bracket', () => {
    const picked = { ...expected, second: [null, null] as const };

    expect(earned([semiFinals([null, 'Spain'], [null, null])])).toEqual([
      'Spain in first: 8 for exact_match',
    ]);
    expect(earned([semiFinals(['Spain', 'Italy'], ['Germany', null])], { picked })).toEqual([
      'Spain in first: 8 for exact_match',
      'Italy in first: 8 for exact_match',
    ]);
  });

  it.each([
    ['round_of_32', 2, 1],
    ['round_of_16', 4, 2],
    ['quarter_finals', 6, 3],
    ['semi_finals', 8, 4],
  ] as const)('earns by the points of the %s', (kind, exactMatch, rightRound) => {
    const { matches } = semiFinals(['Spain', 'Germany'], ['Wales', 'Malta']);

    expect(earned([{ kind, matches }])).toEqual([
      `Spain in first: ${exactMatch} for exact_match`,
      `Germany in first: ${rightRound} for right_round`,
    ]);
  });

  it('earns the easier line where its own match gives nothing, and no line without points', () => {
    const really = semiFinals(['Spain', 'Germany'], ['Wales', 'Malta']);
    const worth = (exactMatch: number, rightRound: number) => ({
      ...points,
      semiFinals: { exactMatch, rightRound },
    });

    expect(earned([really], { worth: worth(0, 3) })).toEqual([
      'Spain in first: 3 for right_round',
      'Germany in first: 3 for right_round',
    ]);
    expect(earned([really], { worth: worth(3, 0) })).toEqual(['Spain in first: 3 for exact_match']);
    expect(earned([really], { worth: worth(0, 0) })).toEqual([]);
  });

  it('earns nothing for a place that was drawn, and not foreseen', () => {
    const { matches } = semiFinals(['Spain', 'Italy'], ['Germany', 'Norway']);
    const drawn = matches.map((one) => ({ ...one, homeOrigin: null }));

    expect(earned([{ kind: 'semi_finals', matches: drawn }])).toEqual([
      'Italy in first: 8 for exact_match',
      'Norway in second: 8 for exact_match',
    ]);
  });

  it('earns nothing in a match that the bracket does not know', () => {
    const { first } = expected as { readonly first: Teams };
    const really = semiFinals(['Spain', 'Italy'], ['Germany', 'Norway']);

    expect(earned([really], { picked: { first } })).toEqual([
      'Spain in first: 8 for exact_match',
      'Italy in first: 8 for exact_match',
    ]);
  });
});

describe('a team that wins one of the last two matches', () => {
  const last = (final: Teams, third: Teams): KnockoutRound[] => [
    { kind: 'third_place', matches: [match('third', third)] },
    { kind: 'final', matches: [match('final', final)] },
  ];

  it('earns its points on top of those for being there, and being third earns only for the win', () => {
    expect(earned(last(['Spain', 'Germany', 'Spain'], ['Italy', 'Norway', 'Italy']))).toEqual([
      'Italy in third: 5 for third_place',
      'Spain in final: 10 for exact_match',
      'Germany in final: 10 for exact_match',
      'Spain in final: 15 for champion',
    ]);
  });

  it('earns nothing when the bracket has another winner, or none', () => {
    const picked = { ...expected, third: ['Italy', 'Norway'] as const };

    expect(
      earned(last(['Spain', 'Germany', 'Germany'], ['Italy', 'Norway', 'Italy']), { picked })
    ).toEqual(['Spain in final: 10 for exact_match', 'Germany in final: 10 for exact_match']);
  });

  it('earns nothing before the match has ended', () => {
    const picked = { ...expected, final: ['Spain', 'Germany'] as const };

    expect(earned(last(['Spain', 'Wales'], [null, null]), { picked })).toEqual([
      'Spain in final: 10 for exact_match',
    ]);
  });

  it('earns no points that the pool does not give', () => {
    const worth = { ...points, final: 0, champion: 7, thirdPlace: 0 };

    expect(
      earned(last(['Spain', 'Germany', 'Spain'], ['Italy', 'Norway', 'Italy']), { worth })
    ).toEqual(['Spain in final: 7 for champion']);
  });

  it('earns nothing for a win in a round before', () => {
    const really = semiFinals(['Spain', 'Italy', 'Spain'], ['Malta', 'Wales', 'Malta']);

    expect(earned([really])).toEqual([
      'Spain in first: 8 for exact_match',
      'Italy in first: 8 for exact_match',
    ]);
  });
});
