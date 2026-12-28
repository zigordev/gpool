import { describe, expect, it } from 'vitest';
import { countryCodeOf, namesOf } from './names.ts';

describe('the names of a team', () => {
  it.each([
    ['Spain', 'España'],
    ['Germany', 'Alemania'],
    ['Netherlands', 'Países Bajos'],
    ['South Korea', 'Corea del Sur'],
    ['Cape Verde', 'Cabo Verde'],
    ['Curaçao', 'Curazao'],
    ['England', 'Inglaterra'],
    ['Scotland', 'Escocia'],
    ['Wales', 'Gales'],
    ['Northern Ireland', 'Irlanda del Norte'],
    ['Republic of Ireland', 'República de Irlanda'],
    ['Bosnia and Herzegovina', 'Bosnia y Herzegovina'],
    ['Ivory Coast', 'Costa de Marfil'],
    ['DR Congo', 'RD del Congo'],
    ['Trinidad and Tobago', 'Trinidad y Tobago'],
    ['Czech Republic', 'República Checa'],
    ['Turkey', 'Turquía'],
  ])('knows %s as %s, whichever of the two is typed', (en, es) => {
    expect(namesOf(en)).toEqual({ names: { en, es }, country: true });
    expect(namesOf(es)).toEqual({ names: { en, es }, country: true });
  });

  it('knows a country typed without its accents, in any case, or with a typographic apostrophe', () => {
    expect(namesOf('ESPANA').names).toEqual({ en: 'Spain', es: 'España' });
    expect(namesOf('mexico').names).toEqual({ en: 'Mexico', es: 'México' });
    expect(namesOf('Côte d’Ivoire').names.es).toBe('Costa de Marfil');
  });

  it("knows the names of FIFA's own lists too", () => {
    expect(namesOf('Türkiye').names.es).toBe('Turquía');
    expect(namesOf('Czechia').names.es).toBe('Chequia');
    expect(namesOf('Korea Republic').names.es).toBe('República de Corea');
    expect(namesOf('USA').names.es).toBe('EE. UU.');
  });

  it.each([
    ['Holanda', 'Netherlands', 'Países Bajos'],
    ['Holland', 'Netherlands', 'Países Bajos'],
    ['EEUU', 'USA', 'EE. UU.'],
    ['Arabia Saudita', 'Saudi Arabia', 'Arabia Saudí'],
    ['RD Congo', 'DR Congo', 'RD del Congo'],
    ['Bosnia', 'Bosnia and Herzegovina', 'Bosnia y Herzegovina'],
    ['Viet Nam', 'Vietnam', 'Vietnam'],
  ])('knows %s as another name of %s', (typed, en, es) => {
    expect(namesOf(typed)).toEqual({ names: { en, es }, country: true });
  });

  it('keeps any other name the same in both languages, and says that it is no country', () => {
    expect(namesOf('Athletic Club')).toEqual({
      names: { en: 'Athletic Club', es: 'Athletic Club' },
      country: false,
    });
  });
});

describe('the code of a country', () => {
  it.each([
    [['USA', 'United States', 'Estados Unidos', 'EEUU', 'EE. UU.'], 'US'],
    [['South Korea', 'Korea Republic', 'Corea del Sur', 'República de Corea'], 'KR'],
    [['Ireland', 'Republic of Ireland', 'Irlanda'], 'IE'],
    [['Ivory Coast', 'Côte d’Ivoire', 'Costa de Marfil'], 'CI'],
    [['Turkey', 'Türkiye', 'Turquía'], 'TR'],
    [['Czechia', 'Czech Republic', 'República Checa', 'Chequia'], 'CZ'],
    [['Northern Ireland', 'Irlanda del Norte'], 'NIR'],
  ])('is one for all of its names, as in %s', (names, code) => {
    expect(names.map(countryCodeOf)).toEqual(names.map(() => code));
  });

  it('is there for countries only', () => {
    expect(countryCodeOf('Athletic Club')).toBe(undefined);
  });
});
