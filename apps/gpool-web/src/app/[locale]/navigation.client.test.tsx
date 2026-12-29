import '@zigordev/ui/ui.css';
import type { ComponentPropsWithRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { family, office } from '../../../test/pools.ts';
import { cleanup, render } from '../../../test/render.tsx';
import { textsIn } from '../../../test/texts.ts';
import { Navigation } from './navigation.client.tsx';

const route = vi.hoisted(() => ({ pathname: '/' }));

vi.mock('../../i18n/navigation.ts', () => ({ usePathname: () => route.pathname }));
vi.mock('../../lib/link.ts', () => ({
  Link: (props: ComponentPropsWithRef<'a'>) => <a {...props} data-next-link="" />,
}));

afterEach(async () => {
  cleanup();
  await page.viewport(414, 896);
});

const pools = [office.shortId, family.shortId];

describe('the main navigation', () => {
  it("shows the pool's four places as a bar on a phone, with links of the router", async () => {
    await page.viewport(390, 844);
    route.pathname = '/p/k7qp4dxm/standings';
    const t = textsIn('en');

    await render(<Navigation pools={pools} open={undefined} />);

    const nav = page.getByRole('navigation', { name: t('nav.label') });
    await expect.element(nav).toBeVisible();
    const links = nav.getByRole('link').elements();
    expect(links.map((link) => `${link.textContent} ${link.getAttribute('href')}`)).toEqual([
      `${t('nav.matches')} /p/k7qp4dxm/matches`,
      `${t('nav.picks')} /p/k7qp4dxm/picks`,
      `${t('nav.standings')} /p/k7qp4dxm/standings`,
      `${t('nav.pool')} /p/k7qp4dxm`,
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

    await render(<Navigation pools={pools} open={undefined} />, 'es');

    const nav = page.getByRole('navigation', { name: t('nav.label') });
    await expect.element(nav.getByRole('button', { name: t('nav.toggle') })).toBeVisible();
    const pool = nav.getByRole('link', { name: t('nav.pool') });
    await expect.element(pool).toHaveAttribute('href', '/p/m3t8wz2c');
    await expect.element(pool).toHaveAttribute('aria-current', 'page');
    await expect
      .element(nav.getByRole('link', { name: t('nav.matches') }))
      .not.toHaveAttribute('aria-current');
  });

  it('keeps the sidebar as the person left it', async () => {
    await page.viewport(1280, 800);
    route.pathname = '/p/k7qp4dxm';
    const t = textsIn('en');

    await render(<Navigation pools={pools} open={false} />);

    await expect
      .element(page.getByRole('button', { name: t('nav.toggle') }))
      .toHaveAttribute('aria-expanded', 'false');
  });

  it('shows nothing on a page of no pool, or of a pool that is not theirs', async () => {
    for (const pathname of ['/', '/pools', '/account', '/p/zzzzzzzz']) {
      route.pathname = pathname;
      const container = await render(<Navigation pools={pools} open={undefined} />);
      expect(container.innerHTML).toBe('');
    }
  });
});
