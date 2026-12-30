import { NextIntlClientProvider } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { testLocale } from '../../../test/locale.ts';
import { family, office } from '../../../test/pools.ts';
import { asHtml, textsIn } from '../../../test/texts.ts';
import { messagesOf } from '../../i18n/messages.ts';
import type { Pool } from '../../lib/pools.ts';
import Home from './page.tsx';

const request = vi.hoisted(() => ({
  user: null as { readonly name: string } | null,
  pools: [] as readonly unknown[],
  lastPool: undefined as string | undefined,
}));

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === 'gpool.last-pool' && request.lastPool !== undefined
        ? { value: request.lastPool }
        : undefined,
  }),
}));
vi.mock('../../lib/auth.ts', () => ({ signedInUser: async () => request.user }));
vi.mock('../../lib/pools-api.ts', () => ({ signedInPools: async () => request.pools }));

afterEach(() => {
  request.user = null;
  request.pools = [];
  request.lastPool = undefined;
});

function signedInWith(pools: readonly Pool[], lastPool?: string): void {
  request.user = { name: 'Ada Lovelace' };
  request.pools = pools;
  request.lastPool = lastPool;
}

async function render(): Promise<string> {
  const locale = testLocale.current;
  return renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={messagesOf(locale)} timeZone="UTC">
      {await Home()}
    </NextIntlClientProvider>
  );
}

function linksIn(html: string): string[] {
  return [...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map(
    ([, href, text]) => `${href} ${text}`
  );
}

async function expectToOpen(path: string): Promise<void> {
  await expect(Home()).rejects.toMatchObject({ digest: expect.stringContaining(`;${path};`) });
}

describe('the start page', () => {
  it('says what Gpool is, and offers a visitor to sign in or to sign up', async () => {
    const t = textsIn('en');

    const html = await render();

    expect(html).toContain(`<h1 class="ds-page-header__title">${asHtml(t('home.title'))}</h1>`);
    expect(html).toContain(asHtml(t('home.what')));
    expect(linksIn(html)).toEqual([
      `/sign-in ${asHtml(t('home.signIn'))}`,
      `/sign-up ${asHtml(t('home.signUp'))}`,
    ]);
  });

  it('says it in Spanish when Spanish is chosen', async () => {
    testLocale.current = 'es';
    const t = textsIn('es');

    const html = await render();

    expect(html).toContain(asHtml(t('home.what')));
    expect(linksIn(html)).toEqual([
      `/es/sign-in ${asHtml(t('home.signIn'))}`,
      `/es/sign-up ${asHtml(t('home.signUp'))}`,
    ]);
  });

  it('opens the matches of the pool that someone signed in had open last', async () => {
    signedInWith([office, family], family.shortId);
    await expectToOpen('/p/m3t8wz2c/matches');

    testLocale.current = 'es';
    await expectToOpen('/es/p/m3t8wz2c/matches');
  });

  it('opens their newest pool when that one is not theirs, or when there is none', async () => {
    signedInWith([office, family], 'zzzzzzzz');
    await expectToOpen('/p/k7qp4dxm/matches');

    signedInWith([family, office]);
    await expectToOpen('/p/m3t8wz2c/matches');
  });

  it('leads someone without a pool to the page where they make one', async () => {
    signedInWith([], office.shortId);

    await expectToOpen('/pools');
  });
});
