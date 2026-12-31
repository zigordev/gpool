import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup, render } from '../../../../test/render.tsx';
import { AskFirst } from './ask-first.client.tsx';

const texts = {
  start: 'Delete this',
  question: 'Delete it, really?',
  confirm: 'Delete it for good',
  keep: 'Keep it',
  failed: 'Nothing was deleted.',
};
const start = page.getByRole('button', { name: texts.start });
const confirm = page.getByRole('button', { name: texts.confirm });
const keep = page.getByRole('button', { name: texts.keep });

afterEach(cleanup);

describe('asking before something goes for good', () => {
  it('asks, and hands the keyboard to the safe answer and back', async () => {
    const onConfirm = vi.fn(async () => {});
    await render(<AskFirst texts={texts} onConfirm={onConfirm} />);

    await userEvent.click(start);
    await expect.element(page.getByRole('alert').getByText(texts.question)).toBeVisible();
    await expect.element(keep).toHaveFocus();
    await userEvent.keyboard('{Enter}');

    await expect.element(start).toHaveFocus();
    await expect.element(page.getByRole('alert')).not.toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('does it once, and stays busy until the page moves on', async () => {
    const onConfirm = vi.fn(async () => {});
    await render(<AskFirst texts={texts} onConfirm={onConfirm} />);

    await userEvent.click(start);
    await userEvent.click(confirm);

    await expect.element(confirm).toHaveAttribute('aria-busy', 'true');
    await expect.element(keep).toBeDisabled();
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it('closes and hands the keyboard back when the page stays', async () => {
    const onConfirm = vi.fn(async () => {});
    await render(<AskFirst texts={texts} tone="neutral" staysAfterwards onConfirm={onConfirm} />);

    await userEvent.click(start);
    await userEvent.click(confirm);

    await expect.element(start).toHaveFocus();
    await expect.element(page.getByRole('alert')).not.toBeInTheDocument();
    await userEvent.click(start);
    await userEvent.click(confirm);
    await vi.waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(2));
  });

  it('says so when it failed, and can be tried again or left', async () => {
    const onConfirm = vi.fn(async () => {
      throw new Error('offline');
    });
    await render(<AskFirst texts={texts} onConfirm={onConfirm} />);

    await userEvent.click(start);
    await userEvent.click(confirm);
    await expect.element(page.getByText(texts.failed)).toBeVisible();
    await userEvent.click(confirm);
    await vi.waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(2));
    await expect.element(keep).toBeEnabled();
    await userEvent.click(keep);
    await userEvent.click(start);

    await expect.element(page.getByText(texts.failed)).not.toBeInTheDocument();
  });

  it('says why it was refused when the answer tells', async () => {
    const onConfirm = vi.fn().mockRejectedValueOnce('used').mockRejectedValueOnce('offline');
    const refusalOf = (error: unknown) => (error === 'used' ? 'Something needs it.' : undefined);
    await render(<AskFirst texts={texts} onConfirm={onConfirm} refusalOf={refusalOf} />);

    await userEvent.click(start);
    await userEvent.click(confirm);
    await expect.element(page.getByText('Something needs it.')).toBeVisible();
    await userEvent.click(confirm);

    await expect.element(page.getByText(texts.failed)).toBeVisible();
    await expect.element(page.getByText('Something needs it.')).not.toBeInTheDocument();
  });
});
