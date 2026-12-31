import { keyOf } from '../pasted-list.ts';

export interface Day {
  readonly year: number | undefined;
  readonly month: number;
  readonly day: number;
}

export interface Clock {
  readonly hour: number;
  readonly minute: number;
  readonly zone: string | undefined;
}

export interface Moments {
  readonly rest: string;
  readonly days: readonly Day[];
  readonly clocks: readonly Clock[];
  readonly zone: string | undefined;
}

type Groups = Readonly<Record<string, string | undefined>>;

export const cut = '\n';

const months = new Map([['setiembre', 9]]);
for (const locale of ['en', 'en-GB', 'es']) {
  for (const style of ['long', 'short'] as const) {
    const names = new Intl.DateTimeFormat(locale, { month: style, timeZone: 'UTC' });
    for (let month = 0; month < 12; month += 1) {
      months.set(keyOf(names.format(Date.UTC(2028, month, 1))), month + 1);
    }
  }
}

const zones = new Map([
  ['BST', '+01:00'],
  ['CET', '+01:00'],
  ['CEST', '+02:00'],
  ['ET', 'America/New_York'],
  ['EST', '-05:00'],
  ['EDT', '-04:00'],
  ['CT', 'America/Chicago'],
  ['CST', '-06:00'],
  ['CDT', '-05:00'],
  ['MT', 'America/Denver'],
  ['MST', '-07:00'],
  ['MDT', '-06:00'],
  ['PT', 'America/Los_Angeles'],
  ['PST', '-08:00'],
  ['PDT', '-07:00'],
]);

const monthWord = [...months.keys()].sort((one, other) => other.length - one.length).join('|');
const space = String.raw`[^\S${cut}]`;
const yearAfter = String.raw`(?:[,-]?${space}*(?:del?${space}+)?(?<year>\d{4})(?![\d:.]))?`;
const dayPatterns = [
  /(?<!\d)(?<year>\d{4})([/-])(?<month>\d{1,2})\2(?<day>\d{1,2})(?!\d)/g,
  /(?<![\d/.-])(?<day>\d{1,2})([/.-])(?<month>\d{1,2})\2(?<year>\d{4}|\d{2})(?!\d)/g,
  new RegExp(
    String.raw`(?<!\d|\d[:h–−-]|\d{2}\.|[^\s\d]\s*\d{1,2}\s*[–−-]\s*)(?<day>\d{1,2})(?:st|nd|rd|th|\.?[ºª])?(?:${space}|-)+(?:(?:de|of)${space}+)?(?<month>${monthWord})\b\.?${yearAfter}`,
    'gi'
  ),
  /(?<![\d/])(?<day>\d{1,2})\/(?<month>\d{1,2})(?![\d/]|\s*(?:de\s+)?final)/gi,
  new RegExp(
    String.raw`\b(?<month>${monthWord})\b\.?${space}+(?<day>\d{1,2})(?:st|nd|rd|th)?(?![\d:])${yearAfter}`,
    'gi'
  ),
];
const clockOrZone = new RegExp(
  [
    String.raw`(?<![\d:.+−–-]|\d,)(?<hour>\d{1,2})(?:(?<mark>[:h.])(?<minute>\d{2})(?::\d{2})?)?(?![\d'’]|:\d)(?:\s*(?:(?<half>[AaPp])\.?\s?[Mm]\b\.?|(?<hours>h(?:oras|rs|s)?)\b\.?))?`,
    String.raw`\b(?:UTC|GMT)(?:\s*(?<sign>[+−–-])\s*(?<offset>\d{1,2})(?::?(?<rest>\d{2}))?)?(?![\d:])`,
    String.raw`\b(?<name>${[...zones.keys()].join('|')})\b`,
  ].join('|'),
  'g'
);

function dayOf(found: Groups): Day {
  const year = found.year === undefined ? undefined : Number(found.year);
  return {
    year: year !== undefined && year < 100 ? 2000 + year : year,
    month: months.get(keyOf(found.month ?? '')) ?? Number(found.month),
    day: Number(found.day),
  };
}

function offsetOf({ sign = '+', offset = '0', rest = '00' }: Groups): string {
  return `${sign === '+' ? '+' : '-'}${offset.padStart(2, '0')}:${rest}`;
}

function clockOf({ hour, mark, minute, half, hours }: Groups): Clock | undefined {
  const isNamed = half !== undefined || hours !== undefined;
  const typed = Number(hour);
  const clock = {
    hour: half === undefined ? typed : (typed % 12) + (half.toLowerCase() === 'p' ? 12 : 0),
    minute: Number(minute ?? 0),
    zone: undefined,
  };
  const isQuarter = typed > 9 && clock.minute % 15 === 0;
  const isClock = isNamed || (mark === '.' ? isQuarter : mark !== undefined);
  return isClock && clock.hour < 24 && clock.minute < 60 ? clock : undefined;
}

export function momentsIn(text: string): Moments {
  const days: Day[] = [];
  const clocks: Clock[] = [];
  const offsets: string[] = [];
  let rest = text;

  function take(pattern: RegExp, isTaken: (found: Groups) => boolean): void {
    rest = rest.replaceAll(pattern, (...found: unknown[]) =>
      isTaken(found.at(-1) as Groups) ? cut : (found[0] as string)
    );
  }

  function placeZone(zone: string | undefined, isNamed: boolean): boolean {
    const last = clocks.at(-1);
    if (last === undefined) {
      return zone !== undefined && !isNamed && offsets.push(zone) > 0;
    }
    clocks[clocks.length - 1] = { ...last, zone: isNamed ? (last.zone ?? zone) : zone };
    return true;
  }

  for (const pattern of dayPatterns) {
    take(pattern, (found) => days.push(dayOf(found)) > 0);
  }
  take(clockOrZone, (found) => {
    if (found.name !== undefined) {
      return placeZone(zones.get(found.name), true);
    }
    if (found.hour === undefined) {
      return placeZone(offsetOf(found), false);
    }
    const clock = clockOf(found);
    return clock !== undefined && clocks.push(clock) > 0;
  });
  return { rest, days, clocks, zone: offsets.length === 1 ? offsets[0] : undefined };
}
