import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { testLocale } from '../../../test/locale.ts';
import { family, office } from '../../../test/pools.ts';
import { asHtml, textsIn } from '../../../test/texts.ts';
import { generateMetadata } from './layout.tsx';

const request = vi.hoisted(() => ({
  cookies: {} as Readonly<Record<string, string>>,
  pathname: '/account',
  user: null as { readonly name: string; readonly email: string } | null,
  pools: [] as readonly unknown[],
  signedInKeeper: vi.fn(async () => false),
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
vi.mock('../../lib/auth.ts', () => ({ signedInUser: async () => request.user }));
vi.mock('../../lib/keeper.ts', () => ({ signedInKeeper: request.signedInKeeper }));
vi.mock('../../lib/pools-api.ts', () => ({ signedInPools: async () => request.pools }));

beforeEach(() => {
  vi.stubEnv('OTEL_SERVICE_NAME', 'gpool-web');
  vi.stubEnv('APP_URL', 'http://gpool.localhost');
  vi.stubEnv('API_URL', 'http://gpool-api:3000');
});

afterEach(() => {
  request.cookies = {};
  request.pathname = '/account';
  request.user = null;
  request.pools = [];
  request.signedInKeeper.mockClear();
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function layout(children: string): Promise<string> {
  const { default: LocaleLayout } = await import('./layout.tsx');
  return renderToStaticMarkup(
    await LocaleLayout({ children, params: Promise.resolve({ locale: testLocale.current }) })
  );
}

function linksIn(html: string): string[] {
  return [...html.matchAll(/<a [^>]*href="([^"]+)"/g)].map(([, href]) => href ?? '');
}

describe('the root layout', () => {
  it('wraps every page in the shell: a skip link, a top bar with the way to sign in, and one main', async () => {
    const t = textsIn('en');

    const html = await layout('page');

    expect(html).toMatch(
      /^<html lang="en" data-product="gpool" data-mode="system"><head><link rel="preload" as="image" href="\/icon.svg"\/><\/head><body><div class="ds-app-shell">/
    );
    expect(html).toContain(
      `<a class="ds-skip-link" href="#main">${asHtml(t('app.skipToContent'))}</a>`
    );
    expect(html).toMatch(/<header class="ds-top-bar [^"]+">/);
    expect(html).toContain(`aria-label="${asHtml(t('app.home'))}"`);
    expect(html).toMatch(
      /href="\/"><img class="[^"]+" src="\/icon.svg" alt="" width="24" height="24"\/>/
    );
    expect(html).toContain(`height="24"/><span>${asHtml(t('app.name'))}</span></a>`);
    expect(html).not.toContain('ds-command-palette');
    expect(html).not.toContain('aria-keyshortcuts');
    expect(html).not.toContain('role="dialog"');
    expect(html).toMatch(
      /<button type="button"[^>]* aria-haspopup="menu" aria-expanded="false"[^>]* aria-labelledby="(\S+)label \1current" class="ds-language-selector__trigger">/
    );
    expect(html).toContain(`hidden="">${asHtml(t('language.label'))}</span>`);
    expect(html).toContain(
      `class="ds-language-selector__current" lang="en">${asHtml(t('language.en'))}</span>`
    );
    expect(html).not.toContain(asHtml(t('language.es')));
    expect(html).not.toContain('role="menu"');
    expect(html).not.toContain('ds-account-menu');
    expect(linksIn(html)).toEqual(['#main', '/', '/sign-in']);
    expect(html).toContain(`href="/sign-in">${asHtml(t('home.signIn'))}</a>`);
    expect(html).not.toContain('<nav');
    expect(html).toMatch(
      /<main id="main" tabindex="-1" class="ds-app-shell__main"><div class="[^"]+">page<\/div><\/main>/
    );
    expect(await generateMetadata()).toEqual({ title: t('app.name') });
    expect(request.signedInKeeper).not.toHaveBeenCalled();
  });

  it('renders the same with browser monitoring on, which starts in the browser only', async () => {
    vi.stubEnv('RUM_URL', '/rum');
    vi.stubEnv('OTEL_RESOURCE_ATTRIBUTES', 'deployment.environment.name=local');

    expect(await layout('page')).toMatch(
      /<main id="main" tabindex="-1" class="ds-app-shell__main"><div class="[^"]+">page<\/div><\/main>/
    );
  });

  it('puts the account menu after the language selector for someone signed in', async () => {
    request.user = { name: 'Ada Lovelace', email: 'ada@example.com' };
    const t = textsIn('en');

    const html = await layout('page');

    expect(html).toMatch(
      new RegExp(
        `<button type="button"[^>]* aria-haspopup="menu" aria-expanded="false"[^>]* aria-label="${asHtml(t('accountMenu.label', { name: 'Ada Lovelace' }))}" class="ds-account-menu__trigger">`
      )
    );
    expect(html).toContain(
      '<span class="ds-account-menu__avatar" aria-hidden="true" data-initials="AL"></span>'
    );
    const selector = html.indexOf('class="ds-language-selector__trigger"');
    expect(selector).toBeGreaterThan(-1);
    expect(selector).toBeLessThan(html.indexOf('class="ds-account-menu__trigger"'));
    expect(html).not.toContain('ada@example.com');
    expect(html).not.toContain('role="menu"');
    expect(linksIn(html)).toEqual(['#main', '/']);
    expect(html).not.toContain('ds-group-switcher');
    expect(html).not.toContain('<nav');
    expect(request.signedInKeeper).toHaveBeenCalledOnce();
  });

  it('gives someone in a pool the switcher after the logo, and the places of the pool on show', async () => {
    request.user = { name: 'Ada Lovelace', email: 'ada@example.com' };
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
    const forAdmins = ['/manage/settings', '/members', '/manage/scoring'].map(
      (place) => `/p/k7qp4dxm${place}`
    );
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
    request.user = { name: 'Ada Lovelace', email: 'ada@example.com' };
    request.pools = [office];

    const html = await layout('page');

    expect(html).toContain('ds-group-switcher');
    expect(html).not.toContain('<nav');
  });

  it('draws the page in the mode the person chose, and in the system setting otherwise', async () => {
    request.cookies = { 'gpool.mode': 'dark' };
    expect(await layout('page')).toMatch(/^<html lang="en" data-product="gpool" data-mode="dark">/);

    request.cookies = { 'gpool.mode': 'sepia' };
    expect(await layout('page')).toMatch(
      /^<html lang="en" data-product="gpool" data-mode="system">/
    );
  });

  it('says it all in Spanish when Spanish is chosen', async () => {
    testLocale.current = 'es';
    request.user = { name: 'Ada Lovelace', email: 'ada@example.com' };
    request.pools = [office];
    request.pathname = '/es/p/k7qp4dxm';
    const t = textsIn('es');

    const html = await layout('página');

    expect(html).toMatch(/^<html lang="es" data-product="gpool" data-mode="system">/);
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

  it('answers 404 for a language the app does not have', async () => {
    const { default: LocaleLayout } = await import('./layout.tsx');

    await expect(
      LocaleLayout({ children: 'page', params: Promise.resolve({ locale: 'fr' }) })
    ).rejects.toHaveProperty('digest', 'NEXT_HTTP_ERROR_FALLBACK;404');
  });
});
