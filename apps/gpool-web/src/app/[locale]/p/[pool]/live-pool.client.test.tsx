import type { UseLiveUpdatesOptions } from '@zigordev/live/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { office } from '../../../../../test/pools.ts';
import { cleanup, render } from '../../../../../test/render.tsx';
import { textsIn } from '../../../../../test/texts.ts';
import { LivePool } from './live-pool.client.tsx';

const live = vi.hoisted(() => ({ options: undefined as UseLiveUpdatesOptions | undefined }));
const api = vi.hoisted(() => ({ get: vi.fn() }));
const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));

vi.mock('@zigordev/live/react', () => ({
  useLiveUpdates: (options: UseLiveUpdatesOptions) => {
    live.options = options;
    return 'open';
  },
}));
vi.mock('../../../../lib/browser-api.ts', () => ({
  browserApi: {
    useMutation: (method: keyof typeof api) => ({ mutateAsync: api[method] }),
  },
}));
vi.mock('../../../../i18n/navigation.ts', () => ({ useRouter: () => router }));

function hear(): void {
  live.options?.onChange({
    channel: `pool:${office.id}`,
    changes: [{ type: 'member.left', id: office.id }],
  });
}

function wake(): void {
  live.options?.onResync?.();
}

beforeEach(async () => {
  api.get.mockResolvedValue(office);
  await render(<LivePool pool={office} />);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const notInIt = page.getByText(textsIn('en')('leaving.notInIt', { pool: office.name }));

describe("a pool's live pages", () => {
  it.each([
    ['on a change', hear],
    ['after a gap', wake],
  ])('are asked for again %s while you are in the pool', async (_when, happen) => {
    happen();

    await vi.waitFor(() => expect(router.refresh).toHaveBeenCalledOnce());
    expect(api.get.mock.calls).toEqual([[{ params: { path: { poolId: office.id } } }]]);
    expect(router.replace).not.toHaveBeenCalled();
    await expect.element(notInIt).not.toBeInTheDocument();
  });

  it.each([
    ['on a change', hear],
    ['after a gap', wake],
  ])('give way to your pools %s once you are not in it, and say so once', async (_when, happen) => {
    api.get.mockRejectedValue({ code: 'pool.not_found' });

    happen();
    happen();

    await expect.element(notInIt).toBeVisible();
    await vi.waitFor(() => expect(router.refresh).toHaveBeenCalledTimes(2));
    expect(router.replace.mock.calls).toEqual([['/pools']]);
    expect(notInIt.elements()).toHaveLength(1);
  });

  it('ask for the page when the API refuses for another reason, such as a session that ended', async () => {
    api.get.mockRejectedValue({ code: 'auth.unauthenticated' });

    wake();

    await vi.waitFor(() => expect(router.refresh).toHaveBeenCalledOnce());
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('stay as they are while nothing answers', async () => {
    const asked = Promise.reject(new TypeError('Failed to fetch'));
    api.get.mockReturnValue(asked);

    wake();

    await asked.catch(() => undefined);
    await expect.element(notInIt).not.toBeInTheDocument();
    expect(router.refresh).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });
});
