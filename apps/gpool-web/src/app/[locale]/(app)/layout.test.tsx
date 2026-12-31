import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { testLocale } from '../../../../test/locale.ts';
import { linksIn, markupOf } from '../../../../test/markup.tsx';
import { family, office } from '../../../../test/pools.ts';
import { asHtml, textsIn } from '../../../../test/texts.ts';
import type { Keeper } from '../../../lib/keeper.ts';
import { useDrawnAt } from './drawn-at.client.tsx';
import AppLayout from './layout.tsx';

const ada = { name: 'Ada Lovelace', email: 'ada@example.com' };

const request = vi.hoisted(() => ({
  cookies: {} as Readonly<Record<string, string>>,
  pathname: '/account',
  user: null as { readonly name: string; readonly email: string } | null,
  pools: [] as readonly unknown[],
  signedInKeeper: vi.fn(async (): Promise<Keeper | undefined> => undefined),
}));

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePathname: () => request.pathname,
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({ locale: testLocale.current }),
  useRouter: () => ({}),
}));
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) =>
      request.cookies[name] === undefined ? undefined : { value: request.cookies[name] },
  }),
}));
vi.mock('../../../lib/auth.ts', () => ({ signedInUser: async () => request.user }));
vi.mock('../../../lib/keeper.ts', () => ({ signedInKeeper: request.signedInKeeper }));
vi.mock('../../../lib/pools-api.ts', () => ({ signedInPools: async () => request.pools }));

afterEach(() => {
  request.cookies = {};
  request.pathname = '/account';
  request.user = null;
  request.pools = [];
  request.signedInKeeper.mockClear();
  vi.useRealTimers();
});

async function layout(children: ReactNode): Promise<string> {
  return markupOf(await AppLayout({ children }));
}

function Drawn() {
  return <time>{useDrawnAt()}</time>;
}

describe("the app's shell", () => {
  it('holds a skip link, a top bar and one main, with the way to sign in for a visitor', async () => {
    const t = textsIn('en');

    const html = await layout('page');

    expect(html).toContain(
      `<div class="ds-app-shell"><a class="ds-skip-link" href="#main">${asHtml(t('app.skipToContent'))}</a>`
    );
    expect(html).toMatch(/<header class="ds-top-bar [^"]+">/);
    expect(html).toContain(`aria-label="${asHtml(t('app.home'))}"`);
    expect(html).toMatch(
      /href="\/"><img class="[^"]+" src="\/icon.svg" alt="" width="24" height="24"\/>/
    );
    expect(html).toContain(`height="24"/>${asHtml(t('app.name'))}</a>`);
    expect(html).not.toContain('ds-command-palette');
    expect(html).not.toContain('aria-keyshortcuts');
    expect(html).not.toContain('role="dialog"');
    expect(html).not.toContain('ds-account-menu');
    expect(linksIn(html)).toEqual(['#main', '/', '/sign-in']);
    expect(html).toContain(`href="/sign-in">${asHtml(t('signIn.title'))}</a>`);
    expect(html).not.toContain('<nav');
    expect(html).toMatch(
      /<main id="main" tabindex="-1" class="ds-app-shell__main"><div class="[^"]+">page<\/div><\/main>/
    );
    expect(request.signedInKeeper).not.toHaveBeenCalled();
  });

  it('offers the languages in the top bar, with the current one on the button', async () => {
    const t = textsIn('en');

    const html = await layout('page');

    expect(html).toMatch(
      /<button type="button"[^>]* aria-haspopup="menu" aria-expanded="false"[^>]* aria-labelledby="(\S+)label \1current" class="ds-language-selector__trigger">/
    );
    expect(html).toContain(`hidden="">${asHtml(t('language.label'))}</span>`);
    expect(html).toContain(
      `class="ds-language-selector__current" lang="en">${asHtml(t('language.en'))}</span>`
    );
    expect(html).not.toContain(asHtml(t('language.es')));
    expect(html).not.toContain('role="menu"');
  });

  it('puts the account menu after the language selector for someone signed in', async () => {
    request.user = ada;
    const t = textsIn('en');

    const html = await layout('page');

    expect(html).toMatch(
      new RegExp(
        `<button type="button"[^>]* aria-haspopup="menu" aria-expanded="false"[^>]* aria-label="${asHtml(t('accountMenu.label', { name: ada.name }))}" class="ds-account-menu__trigger">`
      )
    );
    expect(html).toContain(
      '<span class="ds-account-menu__avatar" aria-hidden="true" data-initials="AL"></span>'
    );
    const selector = html.indexOf('class="ds-language-selector__trigger"');
    expect(selector).toBeGreaterThan(-1);
    expect(selector).toBeLessThan(html.indexOf('class="ds-account-menu__trigger"'));
    expect(html).not.toContain(ada.email);
    expect(html).not.toContain('role="menu"');
    expect(linksIn(html)).toEqual(['#main', '/']);
    expect(html).not.toContain('ds-group-switcher');
    expect(html).not.toContain('<nav');
    expect(request.signedInKeeper).toHaveBeenCalledOnce();
  });

  it('shows the keeper on their picture how many results are missing, and says it to a screen reader', async () => {
    request.user = ada;
    const t = textsIn('en');
    const label = t('accountMenu.label', { name: ada.name });

    request.signedInKeeper.mockResolvedValueOnce({ missingResults: 2 });
    const waiting = await layout('page');

    const said = `${label}, ${t('rounds.missingResults', { count: 2 })}`;
    expect(waiting).toContain(`aria-label="${asHtml(said)}" class="ds-account-menu__trigger"`);
    expect(waiting).toMatch(
      /<span class="ds-badge [^"]+" data-kind="count" data-count="2"><\/span>/
    );

    request.signedInKeeper.mockResolvedValueOnce({ missingResults: 0 });
    const done = await layout('page');

    expect(done).toContain(`aria-label="${asHtml(label)}" class="ds-account-menu__trigger"`);
    expect(done).not.toContain('ds-badge');
  });

  it('gives someone in a pool the switcher after the logo, and the places of the pool on show', async () => {
    request.user = ada;
    request.pools = [office, family];
    request.pathname = '/p/k7qp4dxm/history';
    request.cookies = { 'ds-side-nav': 'closed' };
    const t = textsIn('en');

    const html = await layout('page');

    const switcher = `aria-label="${asHtml(t('pools.switch'))}: ${office.name}"`;
    expect(html.indexOf(switcher)).toBeGreaterThan(html.indexOf('src="/icon.svg" alt=""'));
    expect(html.indexOf(switcher)).toBeLessThan(html.indexOf('ds-language-selector__trigger'));
    expect(html).toMatch(new RegExp(`<span class="[^"]+">${asHtml(t('app.name'))}</span></a>`));
    const places = ['/matches', '/picks', '/standings', ''].map((place) => `/p/k7qp4dxm${place}`);
    const managed = ['/manage/settings', '/members', '/manage/scoring', '/manage/locks'];
    const forAdmins = managed.map((place) => `/p/k7qp4dxm${place}`);
    expect(linksIn(html)).toEqual(['#main', '/', ...places, ...places, ...forAdmins]);
    expect(html).toContain(
      `<nav aria-label="${asHtml(t('nav.label'))}" class="ds-app-nav" data-rail="false">`
    );
    expect(html).toMatch(/<nav [^>]*class="ds-side-nav" data-state="closed">/);
    expect(html.match(/aria-current="page"[^>]* href="\/p\/k7qp4dxm"/g)).toHaveLength(2);
    expect(html.match(/<span class="ds-badge [^>]+>2<\/span>/g)).toHaveLength(2);
    expect(html.match(/<span class="ds-badge [^>]+>3<\/span>/g)).toHaveLength(2);
  });

  it('leaves the places out on a page of no pool', async () => {
    request.user = ada;
    request.pools = [office];

    const html = await layout('page');

    expect(html).toContain('ds-group-switcher');
    expect(html).not.toContain('<nav');
  });

  it('tells its pages when it was drawn, which is before it asks for anything that can change', async () => {
    vi.useFakeTimers({ now: 1_000, toFake: ['Date'] });
    request.user = ada;
    request.signedInKeeper.mockImplementationOnce(async () => {
      vi.setSystemTime(2_000);
      return undefined;
    });

    expect(await layout(<Drawn />)).toContain('<time>1000</time>');
  });

  it('says it all in Spanish when Spanish is chosen', async () => {
    testLocale.current = 'es';
    request.user = ada;
    request.pools = [office];
    request.pathname = '/es/p/k7qp4dxm';
    const t = textsIn('es');

    const html = await layout('página');

    expect(html).toContain(`hidden="">${asHtml(t('language.label'))}</span>`);
    expect(html).toContain(
      `class="ds-language-selector__current" lang="es">${asHtml(t('language.es'))}</span>`
    );
    expect(html).toContain(`<nav aria-label="${asHtml(t('nav.label'))}"`);
    expect(html).toContain(`>${asHtml(t('app.skipToContent'))}</a>`);
    expect(html).toMatch(/href="\/es"><img /);
    expect(html).toMatch(/href="\/es\/p\/k7qp4dxm\/matches"/);
    for (const place of ['nav.matches', 'nav.picks', 'nav.standings', 'nav.pool'] as const) {
      expect(html).toContain(`<span class="ds-app-nav__label">${asHtml(t(place))}</span>`);
    }
  });
});
