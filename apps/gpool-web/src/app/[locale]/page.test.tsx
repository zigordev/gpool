import { NextIntlClientProvider } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { testLocale } from '../../../test/locale.ts';
import { asHtml, textsIn } from '../../../test/texts.ts';
import { messagesOf } from '../../i18n/messages.ts';
import Home from './page.tsx';

const request = vi.hoisted(() => ({
  user: null as { readonly name: string; readonly email: string } | null,
}));

vi.mock('../../lib/auth.ts', () => ({ signedInUser: async () => request.user }));

afterEach(() => {
  request.user = null;
});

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

  it('leads someone signed in to their account', async () => {
    request.user = { name: 'Ada Lovelace', email: 'ada@example.com' };

    expect(linksIn(await render())).toEqual([`/account ${asHtml(textsIn('en')('home.account'))}`]);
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
});
