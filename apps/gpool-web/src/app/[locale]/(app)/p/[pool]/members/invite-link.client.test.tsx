import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup, render } from '../../../../../../../test/render.tsx';
import { textsIn } from '../../../../../../../test/texts.ts';
import { InviteLink } from './invite-link.client.tsx';

const t = textsIn('en');
const code = 'H3KM-7QPA';
const url = `https://gpool.example.com/join?code=${code}`;
const field = page.getByRole('textbox', { name: t('members.link') });
const share = vi.fn(async () => {});
const copy = vi.spyOn(navigator.clipboard, 'writeText');

function sharing(value: unknown): void {
  Object.defineProperty(navigator, 'share', { value, configurable: true });
}

beforeEach(() => {
  sharing(undefined);
  copy.mockResolvedValue(undefined);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  Reflect.deleteProperty(navigator, 'share');
});

describe('the invite link', () => {
  it('shows a short address that selects itself, and copies the whole one', async () => {
    await render(<InviteLink link={url} pool="Office pool" joining="at_once" />);

    await expect.element(field).toHaveValue('gpool.example.com/join?code=H3KM-7QPA');
    await expect.element(field).toHaveAttribute('readonly');
    await expect.element(field).toHaveAccessibleDescription(t('members.canJoin', { code }));
    await userEvent.click(field);
    expect(String(getSelection())).toBe('gpool.example.com/join?code=H3KM-7QPA');

    await userEvent.click(page.getByRole('button', { name: t('members.copy') }));
    await expect.element(page.getByText(t('members.copied'))).toBeVisible();
    expect(copy).toHaveBeenCalledWith(url);
    expect(page.getByRole('button', { name: t('members.share') }).elements()).toEqual([]);
  });

  it('can be shared where the browser can, and says what it does where an admin decides', async () => {
    sharing(share);
    await render(<InviteLink link={url} pool="Office pool" joining="after_approval" />);

    await expect.element(field).toHaveAccessibleDescription(t('members.canAsk', { code }));
    await userEvent.click(page.getByRole('button', { name: t('members.share') }));

    await vi.waitFor(() =>
      expect(share).toHaveBeenCalledWith({ title: 'Join Office pool on Gpool', url })
    );
  });
});
