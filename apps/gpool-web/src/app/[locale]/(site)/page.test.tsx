import { afterEach, describe, expect, it, vi } from 'vitest';
import { testLocale } from '../../../../test/locale.ts';
import { linksIn, markupOf } from '../../../../test/markup.tsx';
import { family, office } from '../../../../test/pools.ts';
import { asHtml, textsIn } from '../../../../test/texts.ts';
import type { Pool } from '../../../lib/pools.ts';
import Front, { generateMetadata } from './page.tsx';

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
vi.mock('../../../lib/auth.ts', () => ({ signedInUser: async () => request.user }));
vi.mock('../../../lib/pools-api.ts', () => ({ signedInPools: async () => request.pools }));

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

function textsOf(html: string, className: string): (string | undefined)[] {
  const pattern = new RegExp(`class="${className}"[^>]*>([^<]+)<`, 'g');
  return [...html.matchAll(pattern)].map(([, text]) => text);
}

async function expectToOpen(path: string): Promise<void> {
  await expect(Front()).rejects.toMatchObject({ digest: expect.stringContaining(`;${path};`) });
}

describe('the front page', () => {
  it('says what Gpool does, with the ways in, a picture and three points', async () => {
    const t = textsIn('en');

    const html = markupOf(await Front());

    expect(textsOf(html, 'ds-hero__label')).toEqual([asHtml(t('front.label'))]);
    expect(html).toContain(`<h1 class="ds-hero__title">${asHtml(t('front.title'))}</h1>`);
    expect(textsOf(html, 'ds-hero__description')).toEqual([asHtml(t('front.description'))]);
    expect(linksIn(html)).toEqual(['/sign-up?next=%2Fpools%2Fnew', '/sign-in']);
    expect(html).toContain(`href="/sign-up?next=%2Fpools%2Fnew">${asHtml(t('pools.make'))}</a>`);
    expect(html).toContain(`href="/sign-in">${asHtml(t('signIn.title'))}</a>`);
    expect(textsOf(html, 'ds-point__title')).toEqual([
      asHtml(t('front.pickTitle')),
      asHtml(t('front.standingsTitle')),
      asHtml(t('front.rulesTitle')),
    ]);
    expect(textsOf(html, 'ds-point__text')).toEqual([
      asHtml(t('front.pickText')),
      asHtml(t('front.standingsText')),
      asHtml(t('front.rulesText')),
    ]);
    expect(await generateMetadata()).toEqual({
      title: `${t('app.name')} — ${t('front.title')}`,
      description: t('front.description'),
    });
  });

  it('shows a pool in a picture, that assistive technology reads as one', async () => {
    const t = textsIn('en');

    const html = markupOf(await Front());

    expect(html).toContain(
      `<div class="ds-app-picture" role="img" aria-label="${asHtml(t('front.pictureLabel'))}"><div class="ds-app-picture__window" inert="">`
    );
    expect(html).toContain(`France ${t('match.score', { home: 3, away: 1 })} Brazil`);
    expect(html).toContain('Spain – Italy');
    expect(html).toContain(`data-tone="success">${asHtml(t('front.picturePoints'))}</span>`);
    expect(html.match(/aria-current="true"/g)).toHaveLength(1);
  });

  it('says it all in Spanish when Spanish is chosen', async () => {
    testLocale.current = 'es';
    const t = textsIn('es');

    const html = markupOf(await Front());

    expect(html).toContain(`<h1 class="ds-hero__title">${asHtml(t('front.title'))}</h1>`);
    expect(html).toContain('España – Italia');
    expect(linksIn(html)).toEqual(['/es/sign-up?next=%2Fpools%2Fnew', '/es/sign-in']);
    expect(await generateMetadata()).toEqual({
      title: `${t('app.name')} — ${t('front.title')}`,
      description: t('front.description'),
    });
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
