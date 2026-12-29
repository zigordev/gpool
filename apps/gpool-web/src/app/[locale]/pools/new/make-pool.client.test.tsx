import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { office, openSeasons } from '../../../../../test/pools.ts';
import { cleanup, render } from '../../../../../test/render.tsx';
import { euro, league } from '../../../../../test/seasons.ts';
import { textsIn } from '../../../../../test/texts.ts';
import { MakePool } from './make-pool.client.tsx';

const api = vi.hoisted(() => ({ create: vi.fn() }));
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));

vi.mock('../../../../lib/browser-api.ts', () => ({
  browserApi: { useMutation: () => ({ mutateAsync: api.create }) },
}));
vi.mock('../../../../i18n/navigation.ts', () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const t = textsIn('en');
const name = page.getByRole('textbox', { name: t('poolForm.name') });
const make = page.getByRole('button', { name: t('poolForm.make') });

describe('making a pool', () => {
  it('asks for its name before it sends anything', async () => {
    await render(<MakePool seasons={openSeasons} />);

    await userEvent.click(make);

    await expect.element(page.getByText(t('fields.required'))).toBeVisible();
    await expect.element(name).toHaveFocus();
    await expect.element(name).toHaveAttribute('maxlength', '50');
    expect(api.create).not.toHaveBeenCalled();
  });

  it('follows the first competition unless another one is chosen, and opens the pool', async () => {
    api.create.mockResolvedValue(office);
    await render(<MakePool seasons={openSeasons} />);
    await expect
      .element(page.getByRole('radio', { name: 'European Championship 2028' }))
      .toBeChecked();

    await userEvent.fill(name, ' Office pool ');
    await userEvent.click(make);
    await vi.waitFor(() => expect(router.push).toHaveBeenCalledWith('/p/k7qp4dxm'));
    expect(api.create).toHaveBeenLastCalledWith({
      body: { name: 'Office pool', seasonId: euro.id },
    });
    expect(router.refresh).toHaveBeenCalled();

    await userEvent.click(page.getByText('First Division 2028-29'));
    await userEvent.click(make);
    await vi.waitFor(() =>
      expect(api.create).toHaveBeenLastCalledWith({
        body: { name: 'Office pool', seasonId: league.id },
      })
    );
  });

  it('asks for another competition when the last match of that one was played meanwhile', async () => {
    api.create.mockRejectedValue({ status: 400, code: 'request.invalid' });
    await render(<MakePool seasons={openSeasons} />);

    await userEvent.fill(name, 'Office pool');
    await userEvent.click(make);

    await expect.element(page.getByRole('alert')).toHaveTextContent(t('poolForm.closed'));
    expect(router.push).not.toHaveBeenCalled();
    expect(router.refresh).toHaveBeenCalled();
  });

  it.each([
    [{ status: 409, code: 'pool.too_many' }, 'poolForm.tooMany'],
    [new Error('offline'), 'poolForm.failed'],
  ] as const)('says why nothing was made, and keeps the name (%#)', async (error, text) => {
    api.create.mockRejectedValue(error);
    await render(<MakePool seasons={openSeasons} />);

    await userEvent.fill(name, 'Office pool');
    await userEvent.click(make);

    await expect.element(page.getByRole('alert')).toHaveTextContent(t(text));
    await expect.element(name).toHaveValue('Office pool');
    expect(router.push).not.toHaveBeenCalled();
    expect(router.refresh).not.toHaveBeenCalled();
  });

  it('calls the competitions by their Spanish names in Spanish', async () => {
    await render(<MakePool seasons={openSeasons} />, 'es');

    await expect.element(page.getByRole('radio', { name: 'Eurocopa 2028' })).toBeChecked();
  });
});
