import { officialPlacings } from './official-placings.ts';
import { originIn } from './origins.ts';

interface PlacingTable {
  readonly signs: readonly string[];
  readonly rows: ReadonlyMap<string, string>;
}

function keyOf(names: Iterable<string>): string {
  return [...names].sort().join(' ');
}

const tables: ReadonlyMap<string, PlacingTable> = new Map(
  officialPlacings.map(({ signs, rows }) => [
    keyOf(signs),
    {
      signs,
      rows: new Map(
        rows
          .trim()
          .split(/\s+/)
          .map((row) => [keyOf(row), row])
      ),
    },
  ])
);

function firstThatFits(signs: readonly string[], groups: readonly string[]): string[] {
  const allowed = signs.map((sign) => {
    const origin = originIn(sign);
    return origin.from === 'group' ? groups.filter((group) => origin.groups.includes(group)) : [];
  });
  const slotOf = new Map<string, number>();

  function seat(slot: number, asked: Set<string>): boolean {
    return (allowed[slot] ?? []).some((group) => {
      if (asked.has(group)) {
        return false;
      }
      asked.add(group);
      const before = slotOf.get(group);
      if (before !== undefined && !seat(before, asked)) {
        return false;
      }
      slotOf.set(group, slot);
      return true;
    });
  }

  if (!signs.every((_, slot) => seat(slot, new Set()))) {
    return [];
  }
  const placed = new Map([...slotOf].map(([group, slot]) => [slot, group]));
  return signs.flatMap((_, slot) => placed.get(slot) ?? []);
}

export function placeWildCards(signs: readonly string[], chosen: readonly string[]): string[] {
  if (signs.length !== chosen.length) {
    return [];
  }
  const groups = [...chosen].sort();
  const table = tables.get(keyOf(signs));
  const row = table?.rows.get(keyOf(groups));
  if (table === undefined || row === undefined) {
    return firstThatFits(signs, groups);
  }
  return signs.map((sign) => row.charAt(table.signs.indexOf(sign)));
}
