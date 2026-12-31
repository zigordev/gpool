import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup, render } from '../../../../../../test/render.tsx';
import { textsIn } from '../../../../../../test/texts.ts';
import { InviteButton } from './invite-button.client.tsx';

const t = textsIn('en');
const url = 'https://gpool.example.com/join?code=H3KM-7QPA';
const invite = page.getByRole('button', { name: t('pool.invite') });
const share = vi.fn();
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

describe('inviting people', () => {
  it('copies the link where the browser cannot share, and says so', async () => {
    await render(<InviteButton link={url} pool="Office pool" />);

    await userEvent.click(invite);

    await expect.element(page.getByText(t('members.copied'))).toBeVisible();
    expect(copy).toHaveBeenCalledWith(url);
  });

  it('opens the share sheet with the link alone, because a text beside it is all that "Copy" there takes', async () => {
    share.mockResolvedValue(undefined);
    sharing(share);
    await render(<InviteButton link={url} pool="Office pool" />);

    await userEvent.click(invite);

    await vi.waitFor(() =>
      expect(share).toHaveBeenCalledWith({ title: 'Join Office pool on Gpool', url })
    );
    expect(copy).not.toHaveBeenCalled();
  });

  it('stays quiet when the person closes the share sheet, and copies when it fails', async () => {
    share.mockRejectedValueOnce(new DOMException('closed', 'AbortError'));
    share.mockRejectedValueOnce(new DOMException('refused', 'NotAllowedError'));
    sharing(share);
    await render(<InviteButton link={url} pool="Office pool" />);

    await userEvent.click(invite);
    await vi.waitFor(() => expect(share).toHaveBeenCalledOnce());
    expect(copy).not.toHaveBeenCalled();

    await userEvent.click(invite);
    await expect.element(page.getByText(t('members.copied'))).toBeVisible();
    expect(copy).toHaveBeenCalledWith(url);
  });

  it('says so when the link could not be copied, in Spanish too', async () => {
    copy.mockRejectedValue(new DOMException('refused', 'NotAllowedError'));
    const spanish = textsIn('es');
    await render(<InviteButton link={url} pool="Office pool" />, 'es');

    await userEvent.click(page.getByRole('button', { name: spanish('pool.invite') }));

    await expect.element(page.getByText(spanish('members.copyFailed'))).toBeVisible();
  });
});
