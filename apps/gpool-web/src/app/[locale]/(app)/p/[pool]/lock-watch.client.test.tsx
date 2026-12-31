import { act, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '../../../../../../test/render.tsx';
import { LockWatch, type LockWatchProps } from './lock-watch.client.tsx';

const refresh = vi.hoisted(() => vi.fn());

vi.mock('./live-pool.client.tsx', () => ({ usePoolRefresh: () => refresh }));

const asOf = '2028-06-14T16:00:00.000Z';
const day = 86_400;

function secondsLater(seconds: number): string {
  return new Date(Date.parse(asOf) + seconds * 1000).toISOString();
}

let bring: (next: LockWatchProps) => Promise<void>;

function Stage({ first }: { readonly first: LockWatchProps }) {
  const [props, set] = useState(first);
  bring = async (next) => act(async () => set(next));
  return <LockWatch {...props} />;
}

async function watch(next: string | undefined): Promise<void> {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  await render(<Stage first={{ asOf, next }} />);
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  refresh.mockClear();
});

describe('the watch over the next lock', () => {
  it('asks for the page when the match locks, by the clock of the server and not all at once', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    await watch(secondsLater(60));

    await vi.advanceTimersByTimeAsync(60_999);
    expect(refresh).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(refresh).toHaveBeenCalledOnce();

    await bring({ asOf: secondsLater(61), next: secondsLater(120) });
    await vi.advanceTimersByTimeAsync(59_999);
    expect(refresh).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(1);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('asks at least once a day while the lock is far away', async () => {
    await watch(secondsLater(60 * day));

    await vi.advanceTimersByTimeAsync(day * 1000 - 1);
    expect(refresh).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it('asks for nothing while no match is open, and stops once the last one has locked', async () => {
    await watch(undefined);
    await vi.advanceTimersByTimeAsync(90 * day * 1000);

    await bring({ asOf, next: secondsLater(60) });
    await bring({ asOf, next: undefined });
    await vi.advanceTimersByTimeAsync(90 * day * 1000);

    expect(refresh).not.toHaveBeenCalled();
  });
});
