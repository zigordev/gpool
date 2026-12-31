import { act, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { office } from '../../../../../../../../test/pools.ts';
import { cleanup, render } from '../../../../../../../../test/render.tsx';
import { textsIn } from '../../../../../../../../test/texts.ts';
import { mostPeople, poolPath } from '../../../../../../../lib/pools.ts';
import { EditSettings, type EditSettingsProps } from './edit-settings.client.tsx';

const api = vi.hoisted(() => ({ patch: vi.fn() }));
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));

vi.mock('../../../../../../../lib/browser-api.ts', () => ({
  browserApi: { useMutation: () => ({ mutateAsync: api.patch }) },
}));
vi.mock('../../../../../../../i18n/navigation.ts', () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const t = textsIn('en');
const name = page.getByRole('textbox', { name: t('poolForm.name') });
const limit = page.getByRole('textbox', { name: t('settings.limit') });
const note = page.getByRole('textbox', { name: t('settings.note') });
const raise = page.getByRole('button', { name: t('settings.raise') });
const lower = page.getByRole('button', { name: t('settings.lower') });
const save = page.getByRole('button', { name: t('settings.save') });
const alert = page.getByRole('alert');

const first: EditSettingsProps['pool'] = { ...office, note: 'Spain – Italy tonight.\nAt nine.' };
const least = 10;

let bring: (changes: Partial<EditSettingsProps['pool']>) => Promise<void>;

function Settings() {
  const [pool, set] = useState(first);
  bring = async (changes) => act(async () => set((before) => ({ ...before, ...changes })));
  return <EditSettings pool={pool} least={least} />;
}

async function expectSaved(...changes: readonly object[]) {
  await vi.waitFor(() => expect(router.push).toHaveBeenCalled());
  expect(router.push).toHaveBeenCalledExactlyOnceWith(poolPath(office.shortId));
  expect(router.refresh).toHaveBeenCalled();
  const params = { path: { poolId: office.id } };
  expect(api.patch.mock.calls).toEqual(changes.map((body) => [{ params, body }]));
}

describe('changing the settings of a pool', () => {
  it('starts from what the pool has, and asks nothing of the API while all stays as it is', async () => {
    await render(<Settings />);

    await expect.element(name).toHaveValue(office.name);
    await expect.element(limit).toHaveValue('20');
    await expect.element(note).toHaveValue(first.note);

    await userEvent.fill(name, `  ${office.name} `);
    await userEvent.click(save);

    await expectSaved();
  });

  it.each([
    ['name', () => userEvent.fill(name, ' Friday five '), { name: 'Friday five' }],
    ['limit', () => userEvent.click(raise), { memberLimit: 21 }],
    ['note', () => userEvent.fill(note, 'One.\nTwo.\n'), { note: 'One.\nTwo.' }],
    ['note, emptied,', () => userEvent.clear(note), { note: null }],
  ] as const)('sends the %s alone when nothing else was changed', async (_what, change, body) => {
    await render(<Settings />);

    await change();
    await userEvent.click(save);

    await expectSaved(body);
  });

  it('sends everything that was changed at once', async () => {
    await render(<Settings />);

    await userEvent.fill(name, 'Friday five');
    await userEvent.fill(limit, '15');
    await userEvent.fill(note, 'Good luck to all of you.');
    await userEvent.click(save);

    await expectSaved({ name: 'Friday five', memberLimit: 15, note: 'Good luck to all of you.' });
    await expect.element(alert).not.toBeInTheDocument();
  });

  it('takes the nearest number that is possible for one below the people who are there', async () => {
    await render(<Settings />);
    await expect
      .element(page.getByText(t('settings.limitHint', { least, most: 200 })))
      .toBeVisible();

    await userEvent.fill(limit, '5');
    await userEvent.tab();
    await expect.element(limit).toHaveValue('10');
    await expect.element(lower).toBeDisabled();

    await userEvent.fill(limit, '3');
    await userEvent.keyboard('{Enter}');

    await expectSaved({ memberLimit: least });
  });

  it('counts an emptied limit as the highest one', async () => {
    await render(<Settings />);

    await userEvent.clear(limit);
    await expect.element(limit).toHaveAttribute('placeholder', String(mostPeople));
    await userEvent.tab();
    await expect.element(limit).toHaveValue('200');
    await expect.element(raise).toBeDisabled();

    await userEvent.click(lower);
    await expect.element(limit).toHaveValue('199');
    await userEvent.clear(limit);
    await userEvent.keyboard('{Enter}');

    await expectSaved({ memberLimit: mostPeople });
  });

  it('asks for a name that was emptied', async () => {
    await render(<Settings />);

    await userEvent.fill(name, '   ');
    await userEvent.click(save);

    await expect.element(page.getByText(t('fields.required'))).toBeVisible();
    await expect.element(name).toHaveFocus();
    expect(api.patch).not.toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();
  });

  it.each([
    [{ status: 409, code: 'pool.limit_too_low', params: { least: 12 } }, 'limitTooLow'],
    [new Error('offline'), 'failed'],
  ] as const)(
    'says why nothing was saved, and keeps what was typed: %o',
    async (refusal, words) => {
      api.patch.mockRejectedValueOnce(refusal).mockResolvedValueOnce(office);
      await render(<Settings />);

      await userEvent.fill(name, 'Friday five');
      await userEvent.click(lower);
      await userEvent.click(save);

      await expect.element(alert).toHaveTextContent(t(`settings.${words}`));
      expect(router.push).not.toHaveBeenCalled();
      expect(router.refresh).toHaveBeenCalledOnce();
      await expect.element(name).toHaveValue('Friday five');
      await expect.element(limit).toHaveValue('19');

      await userEvent.click(save);

      const changes = { name: 'Friday five', memberLimit: 19 };
      await expectSaved(changes, changes);
      await expect.element(alert).not.toBeInTheDocument();
    }
  );

  it('takes what another admin saves, and keeps what was typed here', async () => {
    await render(<Settings />);

    await bring({ name: 'Sunday lunch', memberLimit: 30, note: '' });
    await expect.element(name).toHaveValue('Sunday lunch');
    await expect.element(limit).toHaveValue('30');
    await expect.element(note).toHaveValue('');

    await userEvent.fill(note, 'Kick-off is at nine.');
    await userEvent.click(raise);
    await bring({ name: 'Friday five', memberLimit: 40, note: 'Good luck.' });
    await expect.element(name).toHaveValue('Friday five');
    await expect.element(limit).toHaveValue('31');
    await expect.element(note).toHaveValue('Kick-off is at nine.');

    await userEvent.click(save);
    await expectSaved({ memberLimit: 31, note: 'Kick-off is at nine.' });
  });
});
