import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { office, toOffice } from '../../../../../test/pools.ts';
import { cleanup, render } from '../../../../../test/render.tsx';
import { textsIn } from '../../../../../test/texts.ts';
import { JoinPool } from './join-pool.client.tsx';

const api = vi.hoisted(() => ({ accept: vi.fn() }));
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));

vi.mock('../../../../lib/browser-api.ts', () => ({
  browserApi: { useMutation: () => ({ mutateAsync: api.accept }) },
}));
vi.mock('../../../../i18n/navigation.ts', () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const t = textsIn('en');
const pool = office.name;
const join = page.getByRole('button', { name: t('invitation.join', { pool }) });
const alert = page.getByRole('alert');

describe('joining a pool', () => {
  it('opens the pool once the person is in it', async () => {
    api.accept.mockResolvedValue({ ...toOffice, standing: 'member', shortId: office.shortId });
    await render(<JoinPool code="K7QP4DXM" pool={pool} atOnce />);

    await userEvent.click(join);

    await vi.waitFor(() => expect(router.push).toHaveBeenCalledWith('/p/k7qp4dxm/matches'));
    expect(router.refresh).toHaveBeenCalledOnce();
    expect(api.accept).toHaveBeenCalledWith({ body: { code: 'K7QP4DXM' } });
  });

  it('asks where an admin decides, and stays on the page', async () => {
    api.accept.mockResolvedValue({ ...toOffice, standing: 'asked' });
    await render(<JoinPool code="K7QP4DXM" pool={pool} atOnce={false} />);

    await userEvent.click(page.getByRole('button', { name: t('invitation.ask', { pool }) }));

    await vi.waitFor(() => expect(router.refresh).toHaveBeenCalledOnce());
    expect(router.push).not.toHaveBeenCalled();
    await expect.element(alert).not.toBeInTheDocument();
  });

  it.each(['pool.full', 'invitation.not_found'])(
    'lets the page itself say why when the API answers %s',
    async (code) => {
      api.accept.mockRejectedValue({ code });
      await render(<JoinPool code="K7QP4DXM" pool={pool} atOnce />);

      await userEvent.click(join);

      await vi.waitFor(() => expect(router.refresh).toHaveBeenCalledOnce());
      expect(router.push).not.toHaveBeenCalled();
      await expect.element(alert).not.toBeInTheDocument();
    }
  );

  it.each([
    [{ code: 'pool.too_many' }, 'poolForm.tooMany'],
    [{ code: 'request.rate_limited' }, 'problems.tooMany'],
    [new Error('offline'), 'invitation.failed'],
  ] as const)('says why it did not work, and can be tried again (%#)', async (error, text) => {
    api.accept.mockRejectedValue(error);
    await render(<JoinPool code="K7QP4DXM" pool={pool} atOnce />);

    await userEvent.click(join);

    await expect.element(alert).toHaveTextContent(t(text));
    await expect.element(join).toBeEnabled();
    expect(router.push).not.toHaveBeenCalled();
    expect(router.refresh).not.toHaveBeenCalled();
  });
});
