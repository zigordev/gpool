import type { UseLiveUpdatesOptions } from '@zigordev/live/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '../../../../test/render.tsx';
import { euro } from '../../../../test/seasons.ts';
import { LivePage } from './live-page.client.tsx';

const live = vi.hoisted(() => ({ options: undefined as UseLiveUpdatesOptions | undefined }));
const router = vi.hoisted(() => ({ refresh: vi.fn() }));

vi.mock('@zigordev/live/react', () => ({
  useLiveUpdates: (options: UseLiveUpdatesOptions) => {
    live.options = options;
    return 'open';
  },
}));
vi.mock('../../../i18n/navigation.ts', () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('a live page', () => {
  it('is asked for again on each change, and after a gap, and shows nothing of its own', async () => {
    const container = await render(<LivePage />);
    expect(container.innerHTML).toBe('');
    expect(router.refresh).not.toHaveBeenCalled();

    live.options?.onChange({
      channel: 'seasons',
      changes: [{ type: 'season.updated', id: euro.id }],
    });
    expect(router.refresh).toHaveBeenCalledTimes(1);

    live.options?.onResync?.();
    expect(router.refresh).toHaveBeenCalledTimes(2);
  });
});
