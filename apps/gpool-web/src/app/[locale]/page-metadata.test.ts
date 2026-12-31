import { describe, expect, it } from 'vitest';
import { testLocale } from '../../../test/locale.ts';
import { tabTitle, textsIn } from '../../../test/texts.ts';
import { locales } from '../../i18n/locales.ts';
import { pageMetadata } from './page-metadata.ts';

const pages = [
  ['/sign-in', 'signIn.title', () => import('./(sign-in)/sign-in/page.tsx')],
  ['/sign-up', 'signUp.title', () => import('./(sign-in)/sign-up/page.tsx')],
  ['/two-factor', 'twoFactor.title', () => import('./(sign-in)/two-factor/page.tsx')],
  [
    '/forgot-password',
    'forgotPassword.title',
    () => import('./(sign-in)/forgot-password/page.tsx'),
  ],
  ['/reset-password', 'resetPassword.title', () => import('./(sign-in)/reset-password/page.tsx')],
  ['/account', 'account.title', () => import('./(app)/account/page.tsx')],
  ['/pools', 'pools.title', () => import('./(app)/pools/page.tsx')],
  ['/pools/new', 'pools.make', () => import('./(app)/pools/new/page.tsx')],
  ['/pools/join', 'pools.join', () => import('./(app)/pools/join/page.tsx')],
  ['/data', 'data.title', () => import('./(app)/data/page.tsx')],
  ['a missing page', 'notFound.title', () => import('./(app)/not-found.tsx')],
  [
    "a pool that is not the person's",
    'notFound.title',
    () => import('./(app)/p/[pool]/not-found.tsx'),
  ],
  ['a link that is gone', 'invitation.goneTitle', () => import('./(sign-in)/join/not-found.tsx')],
] as const;

const cases = pages.flatMap(([page, key, load]) =>
  locales.map((locale) => ({ page, key, load, locale }))
);

describe('the title of a page', () => {
  it('names the page first, and then the product', async () => {
    expect(await pageMetadata('Your pools')).toEqual({ title: 'Your pools — Gpool' });
  });

  it.each(cases)('says what $page is, in $locale', async ({ key, load, locale }) => {
    testLocale.current = locale;
    const { generateMetadata } = await load();

    expect(await generateMetadata()).toEqual({ title: tabTitle(locale, textsIn(locale)(key)) });
  });
});
