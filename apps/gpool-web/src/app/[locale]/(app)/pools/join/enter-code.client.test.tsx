import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup, render } from '../../../../../../test/render.tsx';
import { textsIn } from '../../../../../../test/texts.ts';
import { EnterCode } from './enter-code.client.tsx';

const router = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock('../../../../../i18n/navigation.ts', () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const t = textsIn('en');
const code = page.getByRole('textbox', { name: t('join.code') });
const go = page.getByRole('button', { name: t('join.go') });

describe('typing the code of an invitation', () => {
  it('asks for one that can be right before it opens anything', async () => {
    await render(<EnterCode />);

    await userEvent.click(go);
    await expect.element(page.getByText(t('fields.required'))).toBeVisible();
    await expect.element(code).toHaveFocus();

    await userEvent.fill(code, 'K7QP');
    await expect.element(page.getByText(t('fields.inviteCode'))).toBeVisible();
    await userEvent.click(go);
    expect(router.push).not.toHaveBeenCalled();
  });

  it('leaves what is typed as it is, because a phone would make a word of it', async () => {
    await render(<EnterCode />);

    await expect.element(code).toHaveAttribute('autocorrect', 'off');
    await expect.element(code).toHaveAttribute('spellcheck', 'false');
    await expect.element(code).toHaveAttribute('autocapitalize', 'characters');
  });

  it.each(['k7qp4dxm', ' K7QP-4DXM ', 'https://gpool.example.com/es/join?code=K7QP-4DXM'])(
    'opens the invitation from "%s"',
    async (typed) => {
      await render(<EnterCode />);

      await userEvent.fill(code, typed);
      await userEvent.click(go);

      await vi.waitFor(() => expect(router.push).toHaveBeenCalledWith('/join?code=K7QP-4DXM'));
    }
  );
});
