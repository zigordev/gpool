import type { ComponentPropsWithRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup, render } from '../../../../test/render.tsx';
import { textsIn } from '../../../../test/texts.ts';
import type { Locale } from '../../../i18n/locales.ts';
import { Account } from './account-menu.client.tsx';

const actions = vi.hoisted(() => ({
  setMode: vi.fn(async (_mode: unknown) => {}),
  signOut: vi.fn(async (_client: unknown, _go: unknown) => {}),
}));

vi.mock('./mode.ts', () => ({ setMode: actions.setMode }));
vi.mock('../../../lib/sign-in.ts', () => ({ signOut: actions.signOut }));
vi.mock('../../../lib/auth-client.ts', () => ({ getAuthClient: () => 'the auth client' }));
vi.mock('../../../lib/link.ts', () => ({
  Link: (props: ComponentPropsWithRef<'a'>) => <a {...props} data-next-link="" />,
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  delete document.documentElement.dataset.mode;
});

function propsIn(locale: Locale) {
  const t = textsIn(locale);
  return {
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    mode: 'system' as const,
    keeper: false,
    texts: {
      label: t('accountMenu.label', { name: 'Ada Lovelace' }),
      appearance: t('accountMenu.appearance'),
      modes: {
        system: t('accountMenu.system'),
        light: t('accountMenu.light'),
        dark: t('accountMenu.dark'),
      },
      data: t('accountMenu.data'),
      settings: t('accountMenu.settings'),
      signOut: t('account.signOut'),
    },
  };
}

async function open(label: string) {
  await userEvent.click(page.getByRole('button', { name: label }));
  const menu = page.getByRole('menu', { name: label });
  await expect.element(menu).toBeVisible();
  await expect.element(menu).toHaveFocus();
  return menu;
}

describe('the account menu', () => {
  it('shows who is signed in, the mode, the settings and the way out, and leaves the language to its selector', async () => {
    const t = textsIn('en');
    await render(<Account {...propsIn('en')} />);

    const menu = await open(t('accountMenu.label', { name: 'Ada Lovelace' }));

    await expect.element(menu.getByText('ada@example.com')).toBeVisible();
    expect(menu.getByRole('group').elements()).toHaveLength(1);
    const appearance = menu.getByRole('group', { name: t('accountMenu.appearance') });
    await expect
      .element(appearance.getByRole('menuitemradio', { name: t('accountMenu.system') }))
      .toHaveAttribute('aria-checked', 'true');
    expect(menu.getByText(t('language.es')).elements()).toHaveLength(0);
    const settings = menu.getByRole('menuitem', { name: t('accountMenu.settings') });
    await expect.element(settings).toHaveAttribute('href', '/account');
    await expect.element(settings).toHaveAttribute('data-next-link', '');
    await expect.element(menu.getByRole('menuitem', { name: t('account.signOut') })).toBeVisible();
    expect(menu.getByRole('menuitem', { name: t('accountMenu.data') }).elements()).toHaveLength(0);
  });

  it('leads the keeper to the competition data too', async () => {
    const t = textsIn('en');
    await render(<Account {...propsIn('en')} keeper />);

    const menu = await open(t('accountMenu.label', { name: 'Ada Lovelace' }));

    const data = menu.getByRole('menuitem', { name: t('accountMenu.data') });
    await expect.element(data).toHaveAttribute('href', '/data');
    await expect.element(data).toHaveAttribute('data-next-link', '');
    await expect
      .element(menu.getByRole('menuitem', { name: t('accountMenu.settings') }))
      .toBeVisible();
  });

  it('counts the missing results on the picture of the keeper, and says them with its name', async () => {
    const t = textsIn('es');
    const missing = t('rounds.missingResults', { count: 12 });
    await render(<Account {...propsIn('es')} keeper badge={{ count: 12, label: missing }} />, 'es');

    const label = t('accountMenu.label', { name: 'Ada Lovelace' });
    const button = page.getByRole('button', { name: `${label}, ${missing}`, exact: true });
    await expect.element(button).toBeVisible();
    expect(button.element().querySelector('.ds-badge')).toHaveAttribute('data-count', '9+');
  });

  it('turns the page dark at once and keeps the choice through the server action', async () => {
    const t = textsIn('en');
    await render(<Account {...propsIn('en')} />);
    await open(t('accountMenu.label', { name: 'Ada Lovelace' }));

    await userEvent.keyboard('{End}{ArrowUp}{ArrowUp}{Enter}');

    expect(document.documentElement.dataset.mode).toBe('dark');
    await vi.waitFor(() => expect(actions.setMode).toHaveBeenCalledWith('dark'));
  });

  it('speaks Spanish, and signs out with the auth client', async () => {
    const t = textsIn('es');
    const label = t('accountMenu.label', { name: 'Ada Lovelace' });
    await render(<Account {...propsIn('es')} />, 'es');

    const menu = await open(label);

    await expect
      .element(menu.getByRole('group', { name: t('accountMenu.appearance') }))
      .toBeVisible();
    await expect.element(menu.getByRole('menuitem', { name: t('account.signOut') })).toBeVisible();
    await userEvent.keyboard('{End}{Enter}');

    await vi.waitFor(() => expect(actions.signOut).toHaveBeenCalledOnce());
    expect(actions.signOut.mock.calls[0]?.[0]).toBe('the auth client');
    expect(actions.setMode).not.toHaveBeenCalled();
  });
});
