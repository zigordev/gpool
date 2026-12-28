import { keyOf } from '../pasted-list.ts';
import type { Names } from '../teams/schemas.ts';
import { type Heading, headingOf } from './headings.ts';
import { type Clock, type Day, momentsIn } from './moments.ts';

export interface SeasonTeam {
  readonly id: string;
  readonly groupId: string | null;
  readonly names: Names;
}

export interface Side {
  readonly quote: string;
  readonly team: SeasonTeam | null | undefined;
}

export type FindTeam = (name: string) => SeasonTeam | null | undefined;

export interface Row {
  readonly line: number;
  readonly text: string;
  readonly heading: Heading | null | undefined;
  readonly days: readonly Day[];
  readonly clocks: readonly Clock[];
  readonly zone: string | undefined;
  readonly pair: readonly [Side, Side] | undefined;
  readonly hasVersus: boolean;
  readonly isEmpty: boolean;
  readonly first: Side | undefined;
  readonly last: Side | undefined;
}

type Item = Side | 'versus' | 'dash';

const footnote = /\[[^\][]*\]/g;
const inBrackets = /\([^)]*\)/g;
const wholeNumber = /^[+−–-]?\d+$/;
const longestCaption = 40;
const longestHeading = 80;
const longestCell = 200;
const between = /[,;|·•\n]|(?<!\d):|:(?!\d)/;
const separator =
  /(\s*(?<![\d:])\d{1,2}\s*[–−:-]\s*\d{1,2}(?![\d:])\s*|(?:^|\s+)(?:vs?\.?|x|contra)(?:\s+|$)|(?:^|\s+)[-–—](?:\s+|$)|(?<=\p{L})[–—](?=\p{L}))/iu;
const dash = /^[-–—]$/;
const matchNumber = /^(?:match|partido|game)\s*\d{1,3}$/i;
const listMark = /^(?:\d{1,3}[.)]\s+|[*†‡]\s*)|\s*[*†‡]+$/g;
const flag = /^(.*?)\s*\b(?:bandera de|flag of)\s+(.*)$/i;
const unknownDay: Day = { year: undefined, month: 0, day: 0 };

const dayWords = ['today', 'tomorrow', 'hoy', 'manana'];
for (const locale of ['en', 'es']) {
  for (const weekday of ['long', 'short'] as const) {
    const names = new Intl.DateTimeFormat(locale, { weekday, timeZone: 'UTC' });
    dayWords.push(...Array.from({ length: 7 }, (_, at) => keyOf(names.format(at * 86_400_000))));
  }
}
const dayWord = new RegExp(String.raw`^(?:${dayWords.join('|')})\.?\s*\d{0,2}$`);

function tidy(text: string): string {
  return text.replaceAll(/\s+/g, ' ').trim();
}

function isFilled(text: string): boolean {
  return text !== '';
}

function isSide(item: Item | undefined): item is Side {
  return typeof item === 'object';
}

function isTeam(item: Item | undefined): item is Side {
  return isSide(item) && item.team !== undefined;
}

function sideOf(text: string, find: FindTeam): Side {
  const [, before = '', after = ''] = flag.exec(text) ?? [];
  const words = after.split(' ');
  const name =
    before === '' && after !== ''
      ? (words
          .map((_, at) => words.slice(at + 1).join(' '))
          .find((end) => find(end) !== undefined) ?? words.slice(words.length / 2).join(' '))
      : before || text;
  const quote = name.replaceAll(listMark, '');
  const team = find(name);
  return { quote, team: team === undefined ? find(quote) : team };
}

function itemsOf(chunk: string, find: FindTeam): Item[] {
  if (matchNumber.test(chunk)) {
    return ['versus'];
  }
  const whole = sideOf(chunk, find);
  if (whole.team) {
    return [whole];
  }
  for (const { index } of chunk.matchAll(/-/g)) {
    const sides = [chunk.slice(0, index), chunk.slice(index + 1)].map((text) =>
      sideOf(tidy(text), find)
    );
    if (sides.every(isTeam)) {
      return [sides[0] as Side, 'versus', sides[1] as Side];
    }
  }
  return chunk
    .split(separator)
    .map(tidy)
    .flatMap((part, at): Item[] => {
      if (at % 2 === 1) {
        return [dash.test(part) ? 'dash' : 'versus'];
      }
      return part === '' ? [] : [sideOf(part, find)];
    });
}

function isName(item: Item | undefined): item is Side {
  return isSide(item) && item.quote.length <= longestCaption && !/\d/.test(item.quote);
}

function pairOf(items: readonly Item[]): readonly [Side, Side] | undefined {
  for (const [at, item] of items.entries()) {
    const home = items[at - 1];
    const away = items[at + 1];
    if (!isSide(item) && isSide(home) && isSide(away)) {
      const areNames = item === 'versus' && isName(home) && isName(away);
      const isTwice = home.team === away.team && isTeam(home) && home.team !== null;
      if ((isTeam(home) || isTeam(away) || areNames) && !isTwice) {
        return [home, away];
      }
    }
  }
  const [home, away, ...others] = items.filter(isTeam);
  return home !== undefined && away !== undefined && others.length === 0 ? [home, away] : undefined;
}

function headingIn(headings: readonly Heading[]): Heading | null | undefined {
  const named = headings.filter(({ kind }) => kind !== undefined);
  return named.length > 1 ? null : (named[0] ?? headings[0]);
}

export function rowOf(typed: string, line: number, find: FindTeam): Row {
  const cells = typed.replaceAll(footnote, ' ').split('\t').map(tidy).filter(isFilled);
  const isStanding = cells.filter((cell) => wholeNumber.test(cell)).length > 3;
  const days: Day[] = [];
  const clocks: Clock[] = [];
  const zones: string[] = [];
  const headings: Heading[] = [];
  const items: Item[] = [];
  let namesDay = false;
  const read = isStanding ? [] : cells.filter((cell) => cell.length <= longestCell);
  for (const cell of read) {
    const moments = momentsIn(cell);
    const chunks = moments.rest
      .replaceAll(inBrackets, ' ')
      .split(between)
      .map(tidy)
      .filter(isFilled);
    const found: Item[] = [];
    for (const chunk of chunks) {
      const heading = cell.length > longestHeading ? undefined : headingOf(chunk);
      if (heading !== undefined) {
        headings.push(heading);
      } else if (dayWord.test(keyOf(chunk))) {
        namesDay = true;
      } else {
        found.push(...itemsOf(chunk, find));
      }
    }
    if (found.some(isTeam) || chunks.join(' ').length <= longestCaption) {
      days.push(...moments.days);
      clocks.push(...moments.clocks);
    }
    if (moments.zone !== undefined) {
      zones.push(moments.zone);
    }
    items.push(...found);
  }
  const pair = pairOf(items);
  const first = items[0];
  const last = items.at(-1);
  return {
    line,
    text: cells.join(' '),
    heading: pair === undefined && items.some(isTeam) ? undefined : headingIn(headings),
    days: namesDay && days.length === 0 ? [unknownDay] : days,
    clocks,
    zone: zones.length === 1 ? zones[0] : undefined,
    pair,
    hasVersus: items.some((item) => !isSide(item)),
    isEmpty: read.length === cells.length && !items.some(isSide) && headings.length === 0,
    first: isSide(first) ? first : undefined,
    last: isSide(last) ? last : undefined,
  };
}
