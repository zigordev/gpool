import type { UseLiveUpdatesOptions } from '@zigordev/live/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { office } from '../../../../../../test/pools.ts';
import { cleanup, render } from '../../../../../../test/render.tsx';
import { textsIn } from '../../../../../../test/texts.ts';
import { DrawnAt } from '../../drawn-at.client.tsx';
import { LivePool, usePoolRefresh } from './live-pool.client.tsx';

const live = vi.hoisted(() => ({ options: undefined as UseLiveUpdatesOptions | undefined }));
const api = vi.hoisted(() => ({ get: vi.fn() }));
const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));

vi.mock('@zigordev/live/react', () => ({
  useLiveUpdates: (options: UseLiveUpdatesOptions) => {
    live.options = options;
    return 'open';
  },
}));
vi.mock('../../../../../lib/browser-api.ts', () => ({
  browserApi: {
    useMutation: (method: keyof typeof api) => ({ mutateAsync: api[method] }),
  },
}));
vi.mock('../../../../../i18n/navigation.ts', () => ({ useRouter: () => router }));

function hear(...types: string[]): void {
  live.options?.onChange({
    channel: `pool:${office.id}`,
    changes: types.map((type) => ({ type, id: office.id })),
  });
}

function left(): void {
  hear('member.left');
}

function wake(): void {
  live.options?.onResync?.();
}

function AskAgain() {
  const refresh = usePoolRefresh();
  return (
    <button type="button" onClick={refresh}>
      ask again
    </button>
  );
}

const drawnAt = Date.UTC(2026, 11, 31, 12);

beforeEach(async () => {
  api.get.mockResolvedValue(office);
  await render(
    <DrawnAt time={drawnAt}>
      <LivePool pool={office}>
        <AskAgain />
      </LivePool>
    </DrawnAt>
  );
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

const notInIt = page.getByText(textsIn('en')('leaving.notInIt', { pool: office.name }));

describe("a pool's live pages", () => {
  it('say when they were drawn, so that they catch up with what came before their stream', () => {
    expect(live.options?.drawnAt).toBe(drawnAt);
  });

  it.each([
    ['on a change', left],
    ['after a gap', wake],
  ])('are asked for again %s while you are in the pool', async (_when, happen) => {
    happen();

    await vi.waitFor(() => expect(router.refresh).toHaveBeenCalledOnce());
    expect(api.get.mock.calls).toEqual([[{ params: { path: { poolId: office.id } } }]]);
    expect(router.replace).not.toHaveBeenCalled();
    await expect.element(notInIt).not.toBeInTheDocument();
  });

  it.each([
    ['on a change', left],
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

  it('follow your own picks once you stop for a moment, however many you save', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

    hear('picks.updated');
    await vi.advanceTimersByTimeAsync(1_400);
    hear('picks.updated', 'picks.updated');
    await vi.advanceTimersByTimeAsync(1_400);
    expect(api.get).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(100);
    expect(router.refresh).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(router.refresh).toHaveBeenCalledOnce();
  });

  it.each([
    ['beside a pick', () => hear('picks.updated', 'member.left')],
    ['while a pick waits', left],
    ['after a gap while a pick waits', wake],
  ])('follow any other change at once %s, and only once', async (_when, happen) => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    hear('picks.updated');

    happen();

    await vi.advanceTimersByTimeAsync(0);
    expect(router.refresh).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(router.refresh).toHaveBeenCalledOnce();
  });

  it('follow nothing more once you have left them', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    hear('picks.updated');

    cleanup();

    await vi.advanceTimersByTimeAsync(60_000);
    expect(api.get).not.toHaveBeenCalled();
  });

  it('can ask for themselves again', async () => {
    await page.getByRole('button', { name: 'ask again' }).click();

    await vi.waitFor(() => expect(router.refresh).toHaveBeenCalledOnce());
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
