import { NextIntlClientProvider } from 'next-intl';
import { act, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { office } from '../../../../../../../../test/pools.ts';
import { cleanup, render } from '../../../../../../../../test/render.tsx';
import { textsIn } from '../../../../../../../../test/texts.ts';
import { type PicksLock, poolPath } from '../../../../../../../lib/pools.ts';
import { EditLocks } from './edit-locks.client.tsx';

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
const choice = (way: 'kickOff' | 'roundStart' | 'date') =>
  page.getByRole('radio', { name: `${t(`locks.${way}`)} ${t(`locks.${way}Text`)}` });
const kickOff = choice('kickOff');
const roundStart = choice('roundStart');
const oneDate = choice('date');
const date = page.getByLabelText(t('locks.dateLabel'));
const save = page.getByRole('button', { name: t('locks.save') });
const alert = page.getByRole('alert');

const finalNight: PicksLock = { at: 'date', date: '2028-07-09T18:00:00.000Z' };

interface Shown {
  readonly picksLock: PicksLock;
  readonly zone: string;
}

let bring: (next: Partial<Shown>) => Promise<void>;

function Locks({ first }: { readonly first: Shown }) {
  const [{ picksLock, zone }, set] = useState(first);
  bring = async (next) => act(async () => set((before) => ({ ...before, ...next })));
  return (
    <NextIntlClientProvider locale="en" timeZone={zone}>
      <EditLocks pool={{ ...office, picksLock }} />
    </NextIntlClientProvider>
  );
}

async function show(picksLock: PicksLock, zone = 'UTC'): Promise<void> {
  await render(<Locks first={{ picksLock, zone }} />);
}

async function expectSaved(...choices: readonly PicksLock[]): Promise<void> {
  await vi.waitFor(() =>
    expect(router.push).toHaveBeenCalledExactlyOnceWith(poolPath(office.shortId, '/rules'))
  );
  expect(router.refresh).toHaveBeenCalled();
  const params = { path: { poolId: office.id } };
  expect(api.patch.mock.calls).toEqual(
    choices.map((picksLock) => [{ params, body: { picksLock } }])
  );
}

describe('choosing when the picks of a pool lock', () => {
  it('starts from the choice of the pool, and asks nothing of the API while it stays', async () => {
    await show({ at: 'round_start' });

    await expect.element(roundStart).toBeChecked();
    await expect.element(kickOff).not.toBeChecked();
    await expect.element(oneDate).not.toBeChecked();
    await expect.element(date).not.toBeVisible();

    await userEvent.click(save);

    await expectSaved();
  });

  it('saves the way that was chosen, and shows the rules as everyone reads them', async () => {
    await show({ at: 'kick_off' });

    await userEvent.click(roundStart);
    await expect.element(date).not.toBeVisible();
    await userEvent.click(save);

    await expectSaved({ at: 'round_start' });
    await expect.element(alert).not.toBeInTheDocument();
  });

  it('asks for the date only where picks lock on one, and sends it from the clock of the person', async () => {
    await show({ at: 'kick_off' }, 'Europe/Madrid');

    await userEvent.click(oneDate);
    await expect.element(date).toBeVisible();
    await expect
      .element(date)
      .toHaveAccessibleDescription(t('locks.dateHint', { zone: 'Central European Time' }));
    await expect.element(date).toHaveAttribute('max', '9999-12-31T23:59');
    await userEvent.click(save);
    await expect.element(page.getByText(t('fields.required'))).toBeVisible();
    await expect.element(date).toHaveFocus();
    expect(api.patch).not.toHaveBeenCalled();

    await userEvent.fill(date, '2028-06-10T20:45');
    await userEvent.click(save);

    await expectSaved({ at: 'date', date: '2028-06-10T18:45:00.000Z' });
  });

  it('moves the date of a pool that has one', async () => {
    await show(finalNight);

    await userEvent.fill(date, '2028-07-08T18:00');
    await userEvent.click(save);

    await expectSaved({ at: 'date', date: '2028-07-08T18:00:00.000Z' });
  });

  it('leaves a date behind that is not chosen any more', async () => {
    await show(finalNight);
    await expect.element(date).toHaveValue('2028-07-09T18:00');

    await userEvent.clear(date);
    await userEvent.click(kickOff);
    await expect.element(date).not.toBeVisible();
    await userEvent.click(save);

    await expectSaved({ at: 'kick_off' });
  });

  it('shows the date again when the page learns the time zone of the browser', async () => {
    await show(finalNight);

    await bring({ zone: 'Europe/Madrid' });

    await expect.element(date).toHaveValue('2028-07-09T20:00');
    await userEvent.click(save);
    await expectSaved();
  });

  it('keeps a date that was typed by then, and takes it from the clock that it names', async () => {
    await show({ at: 'kick_off' });
    await userEvent.click(oneDate);
    await userEvent.fill(date, '2028-06-10T20:45');

    await bring({ zone: 'Europe/Madrid' });

    await expect.element(oneDate).toBeChecked();
    await expect.element(date).toHaveValue('2028-06-10T20:45');
    await expect
      .element(date)
      .toHaveAccessibleDescription(t('locks.dateHint', { zone: 'Central European Time' }));
    await userEvent.click(save);
    await expectSaved({ at: 'date', date: '2028-06-10T18:45:00.000Z' });
  });

  it('says at the date that it has passed, and saves another one', async () => {
    const errors = [
      { in: 'body', pointer: '/picksLock/date', code: 'date_passed', detail: 'has passed' },
    ];
    api.patch.mockRejectedValueOnce({ status: 400, code: 'request.invalid', params: { errors } });
    await show({ at: 'kick_off' });

    await userEvent.click(oneDate);
    await userEvent.fill(date, '2026-06-10T18:00');
    await userEvent.click(save);
    await expect.element(page.getByText(t('fields.datePassed'))).toBeVisible();
    await expect.element(date).toHaveFocus();
    expect(router.push).not.toHaveBeenCalled();

    await userEvent.fill(date, '2028-06-10T18:00');
    await userEvent.click(save);

    await expectSaved(
      { at: 'date', date: '2026-06-10T18:00:00.000Z' },
      { at: 'date', date: '2028-06-10T18:00:00.000Z' }
    );
  });

  it('says that nothing was saved, and keeps the choice for another try', async () => {
    api.patch.mockRejectedValueOnce(new Error('offline'));
    await show({ at: 'kick_off' });

    await userEvent.click(roundStart);
    await userEvent.click(save);
    await expect.element(alert).toHaveTextContent(t('locks.failed'));
    await expect.element(roundStart).toBeChecked();
    expect(router.push).not.toHaveBeenCalled();

    await userEvent.click(save);

    await expectSaved({ at: 'round_start' }, { at: 'round_start' });
    await expect.element(alert).not.toBeInTheDocument();
  });

  it('takes what another admin saves, unless something was chosen here', async () => {
    await show({ at: 'kick_off' });

    await bring({ picksLock: finalNight });
    await expect.element(oneDate).toBeChecked();
    await expect.element(date).toHaveValue('2028-07-09T18:00');

    await userEvent.click(roundStart);
    await bring({ picksLock: { at: 'kick_off' } });
    await expect.element(roundStart).toBeChecked();

    await userEvent.click(save);
    await expectSaved({ at: 'round_start' });
  });
});
