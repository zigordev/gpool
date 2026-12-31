import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { office } from '../../../../../test/pools.ts';
import { cleanup, render } from '../../../../../test/render.tsx';
import { textsIn } from '../../../../../test/texts.ts';
import type { LeavePoolProps } from './leave-pool.client.tsx';
import { YourPools } from './your-pools.tsx';

const api = vi.hoisted(() => ({ delete: vi.fn() }));
const router = vi.hoisted(() => ({ refresh: vi.fn() }));

vi.mock('../../../../lib/browser-api.ts', () => ({
  browserApi: {
    useMutation: (method: keyof typeof api) => ({ mutateAsync: api[method] }),
  },
}));
vi.mock('../../../../i18n/navigation.ts', () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const t = textsIn('en');
const pool = office.name;
const start = page.getByRole('button', { name: t('leaving.start') });
const confirm = page.getByRole('button', { name: t('leaving.confirm'), exact: true });
const yourPools = page.getByRole('region', { name: t('pools.title') });
const left = page.getByText(t('leaving.left', { pool }));

async function show(
  changes: Partial<LeavePoolProps['pool']> = {},
  nextAdmin: string | null = null
) {
  await render(<YourPools pools={[{ pool: { ...office, ...changes }, nextAdmin }]} />);
}

describe('leaving a pool', () => {
  it.each([
    [{ joining: 'after_approval' }, null, t('leaving.question', { pool })],
    [{ joining: 'at_once' }, null, t('leaving.questionAtOnce', { pool })],
    [{}, 'Ben Carter', t('leaving.passesOn', { pool, name: 'Ben Carter' })],
    [{ memberCount: 1, requestCount: 0 }, null, t('leaving.closes', { pool })],
    [{ memberCount: 1, requestCount: 2 }, null, t('leaving.closesAsked', { pool })],
  ] satisfies [Partial<LeavePoolProps['pool']>, string | null, string][])(
    'says before what comes of it, for %o and %s',
    async (changes, nextAdmin, question) => {
      await show(changes, nextAdmin);

      await userEvent.click(start);

      await expect.element(page.getByRole('alert').getByText(question)).toBeVisible();
      expect(api.delete).not.toHaveBeenCalled();
    }
  );

  it('happens only after a yes, which the page says and then moves on from', async () => {
    api.delete.mockResolvedValue(undefined);
    await show();

    await userEvent.click(start);
    await userEvent.click(confirm);

    await expect.element(left).toBeVisible();
    expect(api.delete).toHaveBeenCalledWith({
      params: { path: { poolId: office.id, memberId: office.memberId } },
    });
    await expect.element(yourPools).toHaveFocus();
    expect(router.refresh).toHaveBeenCalledOnce();
  });

  it('is done when an admin was faster', async () => {
    api.delete.mockRejectedValue({ code: 'pool.not_found' });
    await show();

    await userEvent.click(start);
    await userEvent.click(confirm);

    await expect.element(left).toBeVisible();
    expect(router.refresh).toHaveBeenCalledOnce();
  });

  it('says so when it failed, and the question stays', async () => {
    api.delete.mockRejectedValue(new Error('offline'));
    await show();

    await userEvent.click(start);
    await userEvent.click(confirm);

    await expect.element(page.getByRole('alert').getByText(t('members.failed'))).toBeVisible();
    await expect.element(confirm).toBeEnabled();
    expect(router.refresh).not.toHaveBeenCalled();
  });
});
