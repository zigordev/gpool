import { afterEach, describe, expect, it, vi } from 'vitest';
import { go, localized, pageLocale } from './navigate.ts';

afterEach(() => {
  vi.unstubAllGlobals();
});

function onAPageIn(lang: string): void {
  vi.stubGlobal('document', { documentElement: { lang } });
}

describe('go', () => {
  it('loads the page at the path in full', () => {
    const assign = vi.fn();
    vi.stubGlobal('window', { location: { assign } });

    go('/pools');

    expect(assign).toHaveBeenCalledWith('/pools');
  });

  it("loads it in the page's language", () => {
    const assign = vi.fn();
    vi.stubGlobal('window', { location: { assign } });
    onAPageIn('es');

    go('/account');

    expect(assign).toHaveBeenCalledWith('/es/account');
  });
});

describe('localized', () => {
  it("puts the page's language in front of a path, and leaves English without one", () => {
    onAPageIn('es');
    expect(localized('/')).toBe('/es');
    expect(localized('/sign-in?next=%2Fpools')).toBe('/es/sign-in?next=%2Fpools');

    onAPageIn('en');
    expect(localized('/pools')).toBe('/pools');
  });
});

describe('pageLocale', () => {
  it('reads the language of the page, and takes English for one the app does not know', () => {
    onAPageIn('es');
    expect(pageLocale()).toBe('es');

    onAPageIn('fr');
    expect(pageLocale()).toBe('en');
  });
});
