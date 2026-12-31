import { keyOf } from '../pasted-list.ts';
import { cut } from './moments.ts';

export type Origin =
  | { readonly from: 'group'; readonly place: number; readonly groups: readonly string[] }
  | { readonly from: 'winner' | 'loser'; readonly match: number };

export const originSign = /^(?:[1-9][A-Z]{1,26}|[WL][1-9]\d{0,2})$/;

const role = '(?:winners?|losers?|runners?[ -]up|ganador(?:es)?|vencedor(?:es)?|perdedor(?:es)?)';
const words = String.raw`(?:\s+(?!(?:group|grupo|[a-l]|vs?|x|contra|\d+)\b|[-–—−])[\p{L}\d.-]+){0,3}?`;
const endOfName = String.raw`[^\S${cut}]*(?:$|${cut}|[^\p{L}\d\s#]|(?:vs?|x|contra)\b)`;
const matchNumber = new RegExp(
  [
    String.raw`(?<side>${role}${words}\s+)?`,
    String.raw`(?<![\p{L}\d#])(?:(?<word>match|partido|game)\s*(?:#|n(?:o\.?|\.?º))?\s*|m|#)(?<number>[1-9]\d{0,2})(?![\p{L}\d])`,
    String.raw`(?!\s+${role}${endOfName})`,
  ].join(''),
  'giu'
);

const places: readonly (readonly [string, RegExp])[] = [
  ['1', /^(?:winners?|first|1(?:st|\.?º|r?o|er)|primer(?:o|os)?|ganador(?:es)?|vencedor(?:es)?)$/],
  ['2', /^(?:runnerup|second|2(?:nd|\.?º|d?o)|segundos?)$/],
  ['3', /^(?:third|3(?:rd|\.?º|r?o|er)|tercer(?:o|os)?)$/],
  ['0', /^(?:losers?|perdedor(?:es)?)$/],
];
const fillers = new RegExp(
  `^(?:${[
    'of|the|in|from|best|placed?|teams?|groups?|match|game|no\\.?|#',
    'del?|la|las|el|los|mejor(?:es)?|puesto|lugar|clasificados?|equipos?|grupos?|partido|n\\.?º',
  ].join('|')})$`
);
const aGroup = /\bgr(?:ou|u)p/;

function placeOf(place: string, typed: string): string | undefined {
  const groups = [...new Set(typed.replaceAll(/[^a-l]/g, ''))].sort().join('');
  const areGroups = typed.includes('/') || typed === groups;
  return areGroups ? `${place}${groups.toUpperCase()}` : undefined;
}

function signIn(key: string): string | undefined {
  const [, place, groups] = /^([1-4])\s?([a-l](?:\/?\1?[a-l])*)$/.exec(key) ?? [];
  if (place !== undefined && groups !== undefined) {
    return placeOf(place, groups);
  }
  const [lettersFirst, at] = /^(?=.*([1-4])$)[a-l]\1?(?:\/?[a-l]\1?)*$/.exec(key) ?? [];
  if (lettersFirst !== undefined && at !== undefined) {
    return placeOf(at, lettersFirst.replaceAll(at, ''));
  }
  const [, letter, number] = /^(w|g|l|p|ru)\s?([1-9]\d{0,2})$/.exec(key) ?? [];
  return number && `${letter === 'w' || letter === 'g' ? 'W' : 'L'}${number}`;
}

function signInWords(key: string): string | undefined {
  const found = key
    .replace(/runners?[ -]up/, 'runnerup')
    .split(/[\s-]+/)
    .filter((word) => !fillers.test(word))
    .map((word) => ({ word, place: places.find(([, pattern]) => pattern.test(word))?.[0] }));
  const [named, ...others] = found.filter(({ place }) => place !== undefined);
  const [subject, ...rest] = found.filter(({ place }) => place === undefined);
  const place = named?.place;
  if (place === undefined || subject === undefined || others.length + rest.length > 0) {
    return undefined;
  }
  const [, number] = /^[mp#]?([1-9]\d{0,2})$/.exec(subject.word) ?? [];
  if (number !== undefined) {
    return place === '3' || aGroup.test(key) ? undefined : `${place === '1' ? 'W' : 'L'}${number}`;
  }
  const groups = place === '3' ? /^[a-l](?:\/?[a-l])*$/ : /^[a-l](?:\/[a-l])*$/;
  return place !== '0' && groups.test(subject.word) ? placeOf(place, subject.word) : undefined;
}

export function originOf(name: string): string | undefined {
  const key = keyOf(name)
    .replaceAll('°', 'º')
    .replaceAll(/\s*\/\s*/g, '/');
  return signIn(key) ?? signInWords(key);
}

export function tidySign(sign: string): string {
  const [place, ...groups] = sign;
  return /^\d/.test(sign) ? `${place}${[...new Set(groups)].sort().join('')}` : sign;
}

export function originIn(sign: string): Origin {
  const [first = '', ...others] = sign;
  if (first === 'W' || first === 'L') {
    return { from: first === 'W' ? 'winner' : 'loser', match: Number(others.join('')) };
  }
  return { from: 'group', place: Number(first), groups: others };
}

export function numbersIn(text: string): {
  readonly rest: string;
  readonly numbers: readonly number[];
} {
  const numbers: number[] = [];
  const rest = text.replaceAll(matchNumber, (...found: unknown[]) => {
    const { side, word, number } = found.at(-1) as Readonly<Record<string, string | undefined>>;
    if (side !== undefined) {
      return found[0] as string;
    }
    numbers.push(Number(number));
    return word === undefined ? cut : `${cut}vs${cut}`;
  });
  return { rest, numbers };
}
