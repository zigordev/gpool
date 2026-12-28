import type { Names } from './schemas.ts';

const footballNames: readonly Names[] = [
  { en: 'England', es: 'Inglaterra' },
  { en: 'Scotland', es: 'Escocia' },
  { en: 'Wales', es: 'Gales' },
  { en: 'Northern Ireland', es: 'Irlanda del Norte' },
  { en: 'Republic of Ireland', es: 'República de Irlanda' },
  { en: 'Bosnia and Herzegovina', es: 'Bosnia y Herzegovina' },
  { en: 'Turkey', es: 'Turquía' },
  { en: 'Czech Republic', es: 'República Checa' },
  { en: 'Ivory Coast', es: 'Costa de Marfil' },
  { en: "Côte d'Ivoire", es: 'Costa de Marfil' },
  { en: 'DR Congo', es: 'RD del Congo' },
  { en: 'Congo DR', es: 'RD del Congo' },
  { en: 'Congo', es: 'Congo' },
  { en: 'Trinidad and Tobago', es: 'Trinidad y Tobago' },
  { en: 'Hong Kong', es: 'Hong Kong' },
  { en: 'Palestine', es: 'Palestina' },
  { en: 'USA', es: 'EE. UU.' },
  { en: 'Korea Republic', es: 'República de Corea' },
  { en: 'IR Iran', es: 'RI de Irán' },
  { en: 'China PR', es: 'RP China' },
  { en: 'Chinese Taipei', es: 'China Taipéi' },
];

const alsoCalled = new Map([
  ['arabia saudita', 'saudi arabia'],
  ['bosnia', 'bosnia and herzegovina'],
  ['eeuu', 'usa'],
  ['holanda', 'netherlands'],
  ['holland', 'netherlands'],
  ['rd congo', 'dr congo'],
  ['viet nam', 'vietnam'],
]);

const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];

function countryNames(): Names[] {
  const english = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' });
  const spanish = new Intl.DisplayNames(['es'], { type: 'region', fallback: 'none' });
  return letters
    .flatMap((first) => letters.map((second) => `${first}${second}`))
    .map((code) => ({ en: english.of(code), es: spanish.of(code) }))
    .filter((names): names is Names => names.en !== undefined && names.es !== undefined);
}

export function keyOf(name: string): string {
  return name
    .normalize('NFD')
    .replaceAll(/\p{M}/gu, '')
    .replaceAll('’', "'")
    .replaceAll(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

const byKey = new Map<string, Names>();
for (const names of [...footballNames, ...countryNames()]) {
  for (const key of [keyOf(names.en), keyOf(names.es)]) {
    if (!byKey.has(key)) {
      byKey.set(key, names);
    }
  }
}

export interface Named {
  readonly names: Names;
  readonly country: boolean;
}

export function namesOf(typed: string): Named {
  const key = keyOf(typed);
  const names = byKey.get(alsoCalled.get(key) ?? key);
  return names === undefined
    ? { names: { en: typed, es: typed }, country: false }
    : { names, country: true };
}
