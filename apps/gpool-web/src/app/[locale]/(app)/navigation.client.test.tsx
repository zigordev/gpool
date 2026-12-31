import '@zigordev/ui/ui.css';
import type { ComponentPropsWithRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { family, office } from '../../../../test/pools.ts';
import { cleanup, render } from '../../../../test/render.tsx';
import { textsIn } from '../../../../test/texts.ts';
import { Navigation } from './navigation.client.tsx';

const route = vi.hoisted(() => ({ pathname: '/' }));

vi.mock('../../../i18n/navigation.ts', () => ({ usePathname: () => route.pathname }));
vi.mock('../../../lib/link.ts', () => ({
  Link: (props: ComponentPropsWithRef<'a'>) => <a {...props} data-next-link="" />,
}));

afterEach(async () => {
  cleanup();
  await page.viewport(414, 896);
});

const ownPools = [office, family];

describe('the main navigation', () => {
  it("shows the pool's four places as a bar on a phone, with what waits in each and links of the router", async () => {
    await page.viewport(390, 844);
    route.pathname = '/p/k7qp4dxm/standings';
    const t = textsIn('en');

    await render(<Navigation ownPools={ownPools} open={undefined} />);

    const nav = page.getByRole('navigation', { name: t('nav.label') });
    await expect.element(nav).toBeVisible();
    const links = nav.getByRole('link').elements();
    expect(links.map((link) => `${link.textContent} ${link.getAttribute('href')}`)).toEqual([
      `${t('nav.matches')} /p/k7qp4dxm/matches`,
      `3${t('nav.picks')}${t('picks.missing', { count: 3 })} /p/k7qp4dxm/picks`,
      `${t('nav.standings')} /p/k7qp4dxm/standings`,
      `2${t('nav.pool')}${t('pools.asking', { count: 2 })} /p/k7qp4dxm`,
    ]);
    const standings = nav.getByRole('link', { name: t('nav.standings') });
    await expect.element(standings).toHaveAttribute('aria-current', 'page');
    await expect.element(standings).toHaveAttribute('data-next-link');
    await expect
      .element(nav.getByRole('link', { name: t('nav.pool') }))
      .not.toHaveAttribute('aria-current');
  });

  it('shows them beside the page on a computer, the history of the pool as part of Pool, in Spanish too', async () => {
    await page.viewport(1280, 800);
    route.pathname = '/p/m3t8wz2c/history';
    const t = textsIn('es');

    await render(<Navigation ownPools={ownPools} open={undefined} />, 'es');

    const nav = page.getByRole('navigation', { name: t('nav.label') });
    await expect.element(nav.getByRole('button', { name: t('nav.toggle') })).toBeVisible();
    const pool = nav.getByRole('link', { name: t('nav.pool') });
    await expect.element(pool).toHaveAttribute('href', '/p/m3t8wz2c');
    await expect.element(pool).toHaveAttribute('aria-current', 'page');
    await expect
      .element(nav.getByRole('link', { name: t('nav.matches') }))
      .not.toHaveAttribute('aria-current');
  });

  it('says how many picks are missing beside the page too, and shows no number once all are made', async () => {
    await page.viewport(1280, 800);
    route.pathname = '/p/k7qp4dxm';
    const t = textsIn('en');
    const picks = page.getByRole('link', { name: t('nav.picks') });

    await render(<Navigation ownPools={ownPools} open={undefined} />);
    await expect.element(picks).toHaveAttribute('href', '/p/k7qp4dxm/picks');
    await expect.element(picks).toHaveAccessibleDescription(t('picks.missing', { count: 3 }));
    cleanup();

    route.pathname = '/p/m3t8wz2c';
    await render(<Navigation ownPools={ownPools} open={undefined} />);
    await expect.element(picks).toBeVisible();
    await expect.element(picks).not.toHaveAccessibleDescription();
  });

  it('gives an admin the members beside the page, with the number of people who ask to join', async () => {
    await page.viewport(1280, 800);
    route.pathname = '/p/k7qp4dxm/members';
    const t = textsIn('en');

    await render(<Navigation ownPools={ownPools} open={undefined} />);

    const manage = page.getByRole('list', { name: t('nav.manage') });
    const members = manage.getByRole('link', { name: t('nav.members') });
    const links = manage.getByRole('link').elements();
    const places = ['/manage/settings', '/members', '/manage/scoring', '/manage/locks'];
    expect(links.map((link) => link.getAttribute('href'))).toEqual(
      places.map((place) => `/p/k7qp4dxm${place}`)
    );
    await expect.element(members).toHaveAttribute('aria-current', 'page');
    await expect.element(members).toHaveAccessibleDescription(t('pools.asking', { count: 2 }));
    await expect
      .element(page.getByRole('link', { name: t('nav.pool'), exact: true }))
      .not.toHaveAttribute('aria-current');
  });

  it.each(['settings', 'scoring', 'locks'] as const)(
    'gives an admin %s beside the page, and marks Pool on a phone',
    async (place) => {
      await page.viewport(1280, 800);
      route.pathname = `/p/k7qp4dxm/manage/${place}`;
      const t = textsIn('en');

      await render(<Navigation ownPools={ownPools} open={undefined} />);

      const manage = page.getByRole('list', { name: t('nav.manage') });
      const link = manage.getByRole('link', { name: t(`nav.${place}`) });
      await expect.element(link).toHaveAttribute('href', route.pathname);
      await expect.element(link).toHaveAttribute('aria-current', 'page');
      await expect
        .element(manage.getByRole('link', { name: t('nav.members') }))
        .not.toHaveAttribute('aria-current');

      cleanup();
      await page.viewport(390, 844);
      await render(<Navigation ownPools={ownPools} open={undefined} />);
      await expect
        .element(page.getByRole('link', { name: t('nav.pool') }))
        .toHaveAttribute('aria-current', 'page');
      await expect.element(link).not.toBeInTheDocument();
    }
  );

  it('leaves Manage out for somebody who is no admin, and shows no number while nobody asks', async () => {
    await page.viewport(1280, 800);
    route.pathname = '/p/m3t8wz2c';
    const t = textsIn('en');
    const members = page.getByRole('link', { name: t('nav.members') });

    await render(<Navigation ownPools={ownPools} open={undefined} />);
    await expect.element(page.getByRole('link', { name: t('nav.pool') })).toBeVisible();
    await expect.element(members).not.toBeInTheDocument();
    await expect.element(page.getByText(t('nav.manage'))).not.toBeInTheDocument();
    cleanup();

    route.pathname = '/p/k7qp4dxm';
    await render(<Navigation ownPools={[{ ...office, requestCount: 0 }]} open={undefined} />);
    await expect.element(members).toBeVisible();
    await expect.element(members).not.toHaveAccessibleDescription();
  });

  it('keeps the sidebar as the person left it', async () => {
    await page.viewport(1280, 800);
    route.pathname = '/p/k7qp4dxm';
    const t = textsIn('en');

    await render(<Navigation ownPools={ownPools} open={false} />);

    await expect
      .element(page.getByRole('button', { name: t('nav.toggle') }))
      .toHaveAttribute('aria-expanded', 'false');
  });

  it('shows nothing on a page of no pool, or of a pool that is not theirs', async () => {
    for (const pathname of ['/', '/pools', '/account', '/p/zzzzzzzz']) {
      route.pathname = pathname;
      const container = await render(<Navigation ownPools={ownPools} open={undefined} />);
      expect(container.innerHTML).toBe('');
    }
  });
});
