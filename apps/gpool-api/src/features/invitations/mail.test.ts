import { describe, expect, it } from 'vitest';
import { addressIn, safeName, siteOf } from './mail.ts';

describe('safeName', () => {
  it('keeps a name as it is, on one line', () => {
    expect(safeName('Ane Lopez de Uralde')).toBe('Ane Lopez de Uralde');
    expect(safeName('  Ane\r\n\t L. ')).toBe('Ane L.');
    expect(safeName('Peña F.C. 2.0')).toBe('Peña F. C. 2.0');
  });

  it('cuts a long one at sixty characters', () => {
    expect(safeName('a'.repeat(60))).toBe('a'.repeat(60));
    expect(safeName('a'.repeat(61))).toBe(`${'a'.repeat(59)}…`);
  });

  it('never cuts an emoji in two, because no database takes half of one', () => {
    const name = `${'a'.repeat(58)}😀 and more`;

    expect(safeName(name)).toBe(`${'a'.repeat(58)}😀…`);
    expect(safeName('😀'.repeat(60))).toBe('😀'.repeat(60));
  });

  it('leaves nothing that a mail app would turn into a link', () => {
    expect(safeName('evil.com')).toBe('evil. com');
    expect(safeName('Win at https://evil.com/now')).toBe('Win at https: //evil. com/now');
  });
});

const site = 'https://gpool.example.com';

describe('siteOf', () => {
  it('is the address of the web app, and fails without one', () => {
    expect(siteOf(site)).toBe(site);
    expect(() => siteOf(undefined)).toThrow('AUTH_URL');
  });
});

describe('addressIn', () => {
  it('leads to the page in the language of the reader', () => {
    expect(addressIn(site, 'en', '/p/abc')).toBe('https://gpool.example.com/p/abc');
    expect(addressIn(site, 'es', '/p/abc')).toBe('https://gpool.example.com/es/p/abc');
  });
});
