import { keyOf } from '../pasted-list.ts';
import type { Names } from './schemas.ts';

interface Country {
  readonly code: string;
  readonly names: Names;
}

const footballNames = [
  ['ENG', 'England', 'Inglaterra'],
  ['SCO', 'Scotland', 'Escocia'],
  ['WAL', 'Wales', 'Gales'],
  ['NIR', 'Northern Ireland', 'Irlanda del Norte'],
  ['IE', 'Republic of Ireland', 'República de Irlanda'],
  ['BA', 'Bosnia and Herzegovina', 'Bosnia y Herzegovina'],
  ['TR', 'Turkey', 'Turquía'],
  ['CZ', 'Czech Republic', 'República Checa'],
  ['CI', 'Ivory Coast', 'Costa de Marfil'],
  ['CI', "Côte d'Ivoire", 'Costa de Marfil'],
  ['CD', 'DR Congo', 'RD del Congo'],
  ['CD', 'Congo DR', 'RD del Congo'],
  ['CG', 'Congo', 'Congo'],
  ['TT', 'Trinidad and Tobago', 'Trinidad y Tobago'],
  ['HK', 'Hong Kong', 'Hong Kong'],
  ['PS', 'Palestine', 'Palestina'],
  ['US', 'USA', 'EE. UU.'],
  ['KR', 'Korea Republic', 'República de Corea'],
  ['IR', 'IR Iran', 'RI de Irán'],
  ['CN', 'China PR', 'RP China'],
  ['TW', 'Chinese Taipei', 'China Taipéi'],
] as const;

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

function* countries(): Generator<Country> {
  for (const [code, en, es] of footballNames) {
    yield { code, names: { en, es } };
  }
  const english = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' });
  const spanish = new Intl.DisplayNames(['es'], { type: 'region', fallback: 'none' });
  for (const typed of letters.flatMap((first) => letters.map((second) => `${first}${second}`))) {
    const en = english.of(typed);
    const es = spanish.of(typed);
    if (en !== undefined && es !== undefined) {
      yield { code: new Intl.Locale(`und-${typed}`).region ?? typed, names: { en, es } };
    }
  }
}

const byKey = new Map<string, Country>();
for (const country of countries()) {
  for (const key of [keyOf(country.names.en), keyOf(country.names.es)]) {
    if (!byKey.has(key)) {
      byKey.set(key, country);
    }
  }
}

function countryOf(typed: string): Country | undefined {
  const key = keyOf(typed);
  return byKey.get(alsoCalled.get(key) ?? key);
}

export interface Named {
  readonly names: Names;
  readonly country: boolean;
}

export function namesOf(typed: string): Named {
  const country = countryOf(typed);
  return country === undefined
    ? { names: { en: typed, es: typed }, country: false }
    : { names: country.names, country: true };
}

export function countryCodeOf(typed: string): string | undefined {
  return countryOf(typed)?.code;
}
