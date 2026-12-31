import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup, render } from '../../../../test/render.tsx';
import { SavedChoice } from './saved-choice.client.tsx';

const router = vi.hoisted(() => ({ refresh: vi.fn() }));

vi.mock('../../../i18n/navigation.ts', () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const save = vi.fn(async (_chosen: string): Promise<unknown> => undefined);
const day = page.getByRole('group', { name: 'Lights' }).getByRole('button', { name: 'Day' });
const night = page.getByRole('group', { name: 'Lights' }).getByRole('button', { name: 'Night' });

async function show(): Promise<void> {
  await render(
    <SavedChoice
      label="Lights"
      options={[
        { value: 'day', label: 'Day' },
        { value: 'night', label: 'Night' },
      ]}
      value="day"
      onSave={save}
      failureOf={(error) => `Not saved: ${(error as Error).message}.`}
    />
  );
}

describe('a choice that is saved at once', () => {
  it('shows before it is saved, and asks for the page again afterwards', async () => {
    const saved = Promise.withResolvers<void>();
    save.mockReturnValueOnce(saved.promise);
    await show();
    await expect.element(day).toHaveAttribute('aria-pressed', 'true');

    await userEvent.click(night);

    await expect.element(night).toHaveAttribute('aria-pressed', 'true');
    await expect.element(day).toHaveAttribute('aria-pressed', 'false');
    expect(save.mock.calls).toEqual([['night']]);
    expect(router.refresh).not.toHaveBeenCalled();
    saved.resolve();
    await vi.waitFor(() => expect(router.refresh).toHaveBeenCalledOnce());
  });

  it('goes back to what it was when it was not saved, and says why', async () => {
    save.mockRejectedValueOnce(new Error('offline'));
    await show();

    await userEvent.click(night);

    await expect.element(page.getByText('Not saved: offline.')).toBeVisible();
    await expect.element(day).toHaveAttribute('aria-pressed', 'true');
    await expect.element(night).toHaveAttribute('aria-pressed', 'false');
    expect(router.refresh).not.toHaveBeenCalled();
  });

  it('asks for the page again when the API said no, because the page may be behind', async () => {
    save.mockRejectedValueOnce(Object.assign(new Error('refused'), { code: 'auth.forbidden' }));
    await show();

    await userEvent.click(night);

    await expect.element(page.getByText('Not saved: refused.')).toBeVisible();
    await vi.waitFor(() => expect(router.refresh).toHaveBeenCalledOnce());
    await expect.element(day).toHaveAttribute('aria-pressed', 'true');
  });

  it('saves nothing when it is chosen again', async () => {
    await show();

    await userEvent.click(day);

    expect(save).not.toHaveBeenCalled();
  });
});
