import { keyOf } from '../pasted-list.ts';
import type { Names } from '../teams/schemas.ts';
import { type Heading, headingOf } from './headings.ts';
import { type Clock, cut, type Day, momentsIn } from './moments.ts';
import { numbersIn, originOf } from './origins.ts';

export interface SeasonTeam {
  readonly id: string;
  readonly groupId: string | null;
  readonly names: Names;
}

export interface Side {
  readonly quote: string;
  readonly team: SeasonTeam | null | undefined;
  readonly origin: string | undefined;
}

export type FindTeam = (name: string) => SeasonTeam | null | undefined;

export interface Row {
  readonly line: number;
  readonly text: string;
  readonly heading: Heading | null | undefined;
  readonly days: readonly Day[];
  readonly clocks: readonly Clock[];
  readonly zone: string | undefined;
  readonly number: number | undefined;
  readonly startsWith: number | undefined;
  readonly pair: readonly [Side, Side] | undefined;
  readonly strangers: readonly Side[];
  readonly keepsTime: boolean;
  readonly hasVersus: boolean;
  readonly isEmpty: boolean;
  readonly first: Side | undefined;
  readonly last: Side | undefined;
}

type Item = Side | 'versus' | 'dash' | 'day';

const footnote = /\[[^\][]*\]/g;
const inBrackets = /\([^)]*\)/g;
const wholeNumber = /^[+−–-]?\d+$/;
const longestCaption = 40;
export const longestHeading = 80;
const longestCell = 200;
const mostHyphens = 6;
const between = /[,;|·•\n]|(?<!\d):|:(?!\d)/;
const separator =
  /(\s*(?<![\d:]|(?<!\p{L})[a-l])\d{1,2}\s*[–−:-]\s*\d{1,2}(?![\d:])\s*|(?:^|\s+)(?:vs?\.?|x|contra)(?:\s+|$)|(?:^|\s+)[-–—−](?:\s+|$)|(?<=\p{L})[–—−](?=\p{L}))/iu;
const dash = /^[-–—−]$/;
const numbersBefore = /^(?:\d{1,3}\s+){1,2}/;
const startingNumber = /^[\s,;|(]*([1-9]\d{0,2})(?=[\s.,;)|]|:(?!\d)|$)/;
const endOfPlace = /,[^\S\n]+[^,;|·•\n]+[\s,;|·•]*$/;
const flag = /^(.*?)\s*\b(?:bandera de|flag of)\s+(.*)$/i;
const unknownDay: Day = { year: undefined, month: 0, day: 0 };

const weekdays: string[] = [];
for (const locale of ['en', 'es']) {
  for (const weekday of ['long', 'short'] as const) {
    const names = new Intl.DateTimeFormat(locale, { weekday, timeZone: 'UTC' });
    const days = Array.from({ length: 7 }, (_, at) => names.format(at * 86_400_000));
    weekdays.push(...days, ...days.map(keyOf));
  }
}
const dayWord = new RegExp(
  String.raw`^(?:today|tomorrow|hoy|manana|${weekdays.join('|')})\.?\s*\d{0,2}$`
);
const lastDay = new RegExp(String.raw`\s+(?:${weekdays.join('|')})\.?$`, 'iu');
const listMark = /^(?:\d{1,3}[.)]\s+|[-–—−]\s+|[*†‡"“”«»]+\s*)|\s*[*†‡"“”«»]+$/gu;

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
  const typed = name.replaceAll(listMark, '');
  const bare = typed.replace(lastDay, '');
  const quote = [name, typed, bare].find((one) => find(one) !== undefined) ?? bare;
  const team = find(quote);
  return { quote, team, origin: team === null ? originOf(quote) : undefined };
}

function isName(item: Item | undefined): item is Side {
  return isSide(item) && item.quote.length <= longestCaption && /^\D+$/.test(item.quote);
}

function areTeams(home: Side, away: Side): boolean {
  return isTeam(home) && isTeam(away);
}

function isWithStranger(home: Side, away: Side): boolean {
  return isTeam(home) !== isTeam(away) && isName(home) && isName(away);
}

function aroundHyphen(
  text: string,
  find: FindTeam,
  isPair: (home: Side, away: Side) => boolean
): readonly [Side, Side] | undefined {
  for (const { index } of [...text.matchAll(/-/g)].slice(0, mostHyphens)) {
    const home = sideOf(tidy(text.slice(0, index)), find);
    const away = sideOf(tidy(text.slice(index + 1)), find);
    if (isPair(home, away)) {
      return [home, away];
    }
  }
  return undefined;
}

function partOf(text: string, find: FindTeam): Item[] {
  const bare = text.replaceAll(listMark, '');
  if (bare === '') {
    return [];
  }
  if (dayWord.test(keyOf(bare))) {
    return ['day'];
  }
  const side = sideOf(text, find);
  const pair = side.team ? undefined : aroundHyphen(text, find, areTeams);
  const items: Item[] = pair === undefined ? [side] : [pair[0], 'versus', pair[1]];
  const last = pair?.[1] ?? side;
  const isDayBehind = isTeam(last) && lastDay.test(text) && !lastDay.test(last.quote);
  return isDayBehind ? [...items, 'day'] : items;
}

function itemsIn(chunk: string, find: FindTeam): Item[] {
  const parts = sideOf(chunk, find).team ? [chunk] : chunk.split(separator).map(tidy);
  return parts.flatMap((part, at): Item[] => {
    const isBetween = at % 2 === 1;
    return isBetween ? [dash.test(part) ? 'dash' : 'versus'] : partOf(part, find);
  });
}

function itemsOf(chunk: string, find: FindTeam): Item[] {
  const bare = chunk.replace(numbersBefore, '');
  const numbered = bare === chunk ? [] : itemsIn(bare, find);
  return numbered.filter(isTeam).length === 2 ? numbered : itemsIn(chunk, find);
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

function strangersIn(items: readonly Item[], find: FindTeam): readonly Side[] {
  const sides = items.filter(isSide);
  if (!sides.some(isTeam)) {
    const halves = sides.map(({ quote }) => aroundHyphen(quote, find, isWithStranger));
    return halves.flatMap((pair) => pair?.filter((side) => !isTeam(side)) ?? []);
  }
  const [at, ...others] = sides.flatMap(({ team }, index) => (team ? [index] : []));
  return at === undefined || others.length > 0 ? [] : [sides[at - 1], sides[at + 1]].filter(isName);
}

function partsOf(cell: string) {
  const asTyped = momentsIn(cell);
  const named = numbersIn(cell);
  const moments = named.numbers.length === 0 ? asTyped : momentsIn(named.rest);
  const { days, clocks, rest } = moments;
  return days.length < asTyped.days.length || clocks.length < asTyped.clocks.length
    ? { moments: asTyped, ...numbersIn(asTyped.rest) }
    : { moments, numbers: named.numbers, rest };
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
  const numbers = new Set<number>();
  const rests: string[] = [];
  const headings: Heading[] = [];
  const items: Item[] = [];
  const countries = new Set<Item>();
  let namesDay = false;
  const read = isStanding ? [] : cells.filter((cell) => cell.length <= longestCell);
  for (const cell of read) {
    const { moments, rest, ...named } = partsOf(cell);
    for (const number of named.numbers) {
      numbers.add(number);
    }
    rests.push(rest);
    const chunks = rest.replaceAll(inBrackets, ' ').split(between).map(tidy).filter(isFilled);
    const found: Item[] = [];
    for (const chunk of chunks) {
      const heading = cell.length > longestHeading ? undefined : headingOf(chunk);
      if (heading !== undefined) {
        headings.push(heading);
      } else {
        const inChunk = itemsOf(chunk, find);
        namesDay ||= inChunk.includes('day');
        found.push(...inChunk.filter((item) => item !== 'day'));
      }
    }
    const [place, country] = found.slice(-2);
    if (isName(place) && !isTeam(place) && isTeam(country) && endOfPlace.test(moments.rest)) {
      countries.add(country);
    }
    const isShort = chunks.join(' ').length <= longestCaption;
    if (isShort || found.some(isTeam) || strangersIn(found, find).length > 0) {
      days.push(...moments.days);
      clocks.push(...moments.clocks);
    }
    if (moments.zone !== undefined) {
      zones.push(moments.zone);
    }
    items.push(...found);
  }
  const playing = items.filter((item) => !countries.has(item));
  const pair = pairOf(playing);
  const isLeft = pair === undefined && clocks.length > 0;
  const strangers = isLeft ? strangersIn(playing, find) : [];
  const first = playing[0];
  const last = playing.at(-1);
  const [number] = numbers;
  const [, start] = startingNumber.exec(rests.join(cut)) ?? [];
  return {
    line,
    text: cells.join(' '),
    heading: pair === undefined && items.some(isTeam) ? undefined : headingIn(headings),
    days: namesDay && days.length === 0 ? [unknownDay] : days,
    clocks,
    zone: zones.length === 1 ? zones[0] : undefined,
    number: numbers.size === 1 ? number : undefined,
    startsWith: start === undefined ? undefined : Number(start),
    pair,
    strangers: isLeft && strangers.length === 0 ? strangersIn(items, find) : strangers,
    keepsTime: strangers.length > 0,
    hasVersus: items.some((item) => !isSide(item)),
    isEmpty: read.length === cells.length && !items.some(isSide) && headings.length === 0,
    first: isSide(first) ? first : undefined,
    last: isSide(last) ? last : undefined,
  };
}
