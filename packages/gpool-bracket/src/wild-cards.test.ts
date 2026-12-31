import { describe, expect, it } from 'vitest';
import { officialPlacings } from './official-placings.ts';
import { placeWildCards } from './wild-cards.ts';

function setsOf(letters: string, size: number): string[] {
  if (size === 0) {
    return [''];
  }
  return [...letters].flatMap((letter, at) =>
    setsOf(letters.slice(at + 1), size - 1).map((others) => letter + others)
  );
}

function fits(signs: readonly string[], placed: readonly string[]): boolean {
  return (
    new Set(placed).size === signs.length &&
    signs.every((sign, slot) => sign.slice(1).includes(placed[slot] ?? '-'))
  );
}

describe('the official tables', () => {
  it.each([
    { name: 'four of six groups', letters: 'ABCDEF', size: 4, sets: 15 },
    { name: 'eight of twelve groups', letters: 'ABCDEFGHIJKL', size: 8, sets: 495 },
  ])('place every choice of $name', ({ letters, size, sets }) => {
    const table = officialPlacings.find(({ signs }) => signs.length === size);
    const signs = table?.signs ?? [];
    const rows = table?.rows.trim().split(/\s+/) ?? [];
    const choices = setsOf(letters, size);
    expect(choices).toHaveLength(sets);
    expect(rows.map((row) => [...row].sort().join('')).sort()).toEqual(choices);
    const placed = choices.map((choice) => placeWildCards(signs, [...choice]));
    expect(placed.filter((one) => !fits(signs, one))).toEqual([]);
    expect(placed.map((one) => one.join('')).sort()).toEqual([...rows].sort());
  });

  it('decide who meets whom, in whatever order the matches and the groups come', () => {
    expect(placeWildCards(['3ADEF', '3DEF', '3ABC', '3ABCD'], ['A', 'B', 'C', 'D'])).toEqual([
      'A',
      'D',
      'C',
      'B',
    ]);
    expect(placeWildCards(['3ABCD', '3ABC', '3DEF', '3ADEF'], ['F', 'D', 'B', 'C'])).toEqual([
      'C',
      'B',
      'D',
      'F',
    ]);
  });
});

describe('matches that no official table knows', () => {
  const signs = ['3ABF', '3ABC', '3CDE', '3BEF'];

  it('get a placing that fits, the same one each time', () => {
    const placings = setsOf('ABCDEF', 4)
      .map((choice) => [choice, placeWildCards(signs, [...choice])] as const)
      .filter(([, placed]) => placed.length > 0);
    expect(placings.length).toBeGreaterThan(10);
    for (const [choice, placed] of placings) {
      expect(fits(signs, placed), choice).toBe(true);
      expect(placeWildCards(signs, [...choice].reverse())).toEqual(placed);
    }
  });

  it('may all name the same groups', () => {
    expect(placeWildCards(['3ABC', '3ABC'], ['C', 'A'])).toEqual(['C', 'A']);
  });

  it('stay empty when nothing fits', () => {
    expect(placeWildCards(['3AB', '3AB'], ['A', 'C'])).toEqual([]);
    expect(placeWildCards(['W12'], ['A'])).toEqual([]);
  });
});

it('waits until as many groups are chosen as there are places', () => {
  expect(placeWildCards(['3ABC', '3ABD'], ['A'])).toEqual([]);
  expect(placeWildCards(['3ABC', '3ABD'], ['A', 'B', 'C'])).toEqual([]);
  expect(placeWildCards([], [])).toEqual([]);
});
