import type { stageKinds } from '../../db/schema.ts';
import { keyOf } from '../pasted-list.ts';
import type { RoundKind } from '../seasons/formats.ts';

export interface Heading {
  readonly stage: (typeof stageKinds)[number];
  readonly kind?: RoundKind;
  readonly position?: number;
}

const matchday = /^(?:matchday|matchweek|jornada|fecha|round|ronda)(\d{1,2})(?:(?:of|de)\d{1,2})?$/;
const matchdayAfter = /^(\d{1,2})[aª]?jornada$/;
const table = /^(?:group|grupo)[a-z]$|^groupstage$|^fasedegrupos$/;
const knockout =
  /^knockout(?:stage|phase|s)?$|^(?:segundafase|fasefinal|(?:fasede?|fase)?eliminatorias?)$/;
const rounds: readonly (readonly [RegExp, RoundKind])[] = [
  [/^(?:roundof|last)32$|^dieciseisavos(?:definal)?$|^116(?:definal|final)$/, 'round_of_32'],
  [/^(?:roundof|last)16$|^octavos(?:definal)?\d?$|^18(?:definal|final)$/, 'round_of_16'],
  [/^quarterfinals?\d?$|^cuartos(?:definal)?\d?$|^14(?:definal|final)$/, 'quarter_finals'],
  [/^semifinal(?:e?s)?\d?$/, 'semi_finals'],
  [
    /^(?:matchfor|playofffor|partidoporel)?(?:third|3rd|tercery?(?:cuarto)?)(?:place|puesto|lugar)(?:playoff|match|final)?$|^bronze(?:medal)?(?:match|final)$/,
    'third_place',
  ],
  [/^(?:the|la|gran)?final$/, 'final'],
];

export function headingOf(text: string): Heading | undefined {
  const key = keyOf(text).replaceAll(/[^\p{L}\d]/gu, '');
  const day = matchday.exec(key) ?? matchdayAfter.exec(key);
  if (day !== null) {
    return { stage: 'table', kind: 'matchday', position: Number(day[1]) };
  }
  if (table.test(key)) {
    return { stage: 'table' };
  }
  if (knockout.test(key)) {
    return { stage: 'knockout' };
  }
  const kind = rounds.find(([pattern]) => pattern.test(key))?.[1];
  return kind === undefined ? undefined : { stage: 'knockout', kind };
}
