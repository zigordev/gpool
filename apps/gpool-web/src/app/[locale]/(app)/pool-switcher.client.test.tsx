import '@zigordev/ui/ui.css';
import type { ComponentPropsWithRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { family, office } from '../../../../test/pools.ts';
import { cleanup, render } from '../../../../test/render.tsx';
import { textsIn } from '../../../../test/texts.ts';
import { PoolSwitcher } from './pool-switcher.client.tsx';

const route = vi.hoisted(() => ({ pathname: '/' }));

vi.mock('../../../i18n/navigation.ts', () => ({ usePathname: () => route.pathname }));
vi.mock('../../../lib/link.ts', () => ({
  Link: (props: ComponentPropsWithRef<'a'>) => <a {...props} data-next-link="" />,
}));

afterEach(async () => {
  cleanup();
  await page.viewport(414, 896);
});

const pools = [
  {
    shortId: office.shortId,
    name: office.name,
    competition: 'Eurocopa 2028',
    admin: true,
    missingPicks: 3,
  },
  {
    shortId: family.shortId,
    name: family.name,
    competition: 'Primera 2028-29',
    admin: false,
    missingPicks: 0,
  },
];

describe('the pool switcher', () => {
  it('names the pool on show, and opens the others with their missing picks and the ways into a new one', async () => {
    await page.viewport(1280, 800);
    route.pathname = '/p/k7qp4dxm/picks';
    const t = textsIn('en');
    await render(<PoolSwitcher pools={pools} />);

    await userEvent.click(page.getByRole('button', { name: `${t('pools.switch')}: Office pool` }));

    const menu = page.getByRole('menu', { name: t('pools.title') });
    await expect.element(menu).toBeVisible();
    const items = menu.getByRole('menuitem').elements();
    expect(items.map((item) => `${item.textContent} ${item.getAttribute('href')}`)).toEqual([
      `Office poolEurocopa 2028 · ${t('picks.missing', { count: 3 })}${t('pools.admin')} /p/k7qp4dxm/matches`,
      'La familia del domingoPrimera 2028-29 /p/m3t8wz2c/matches',
      `${t('pools.join')} /pools/join`,
      `${t('pools.make')} /pools/new`,
    ]);
    expect(items.map((item) => item.getAttribute('aria-current'))).toEqual([
      'true',
      null,
      null,
      null,
    ]);
    expect(items.every((item) => item.hasAttribute('data-next-link'))).toBe(true);
  });

  it('opens a sheet on a phone, and is named by its list on a page of no pool, in Spanish too', async () => {
    await page.viewport(390, 844);
    route.pathname = '/account';
    const t = textsIn('es');
    await render(<PoolSwitcher pools={pools} />, 'es');

    const name = `${t('pools.switch')}: ${t('pools.title')}`;
    await userEvent.click(page.getByRole('button', { name }));

    const sheet = page.getByRole('dialog', { name: t('pools.title') });
    await expect.element(sheet).toBeVisible();
    await expect
      .element(sheet.getByRole('link', { name: 'La familia del domingo Primera 2028-29' }))
      .toHaveAttribute('href', '/p/m3t8wz2c/matches');
    await expect
      .element(sheet.getByRole('link', { name: t('pools.join') }))
      .toHaveAttribute('href', '/pools/join');
    await expect
      .element(sheet.getByRole('link', { name: t('pools.make') }))
      .toHaveAttribute('href', '/pools/new');
    await expect.element(sheet.getByRole('button', { name: t('pools.close') })).toBeVisible();
  });
});
