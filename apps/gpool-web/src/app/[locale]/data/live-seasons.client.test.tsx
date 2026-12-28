import type { UseLiveUpdatesOptions } from '@zigordev/live/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '../../../../test/render.tsx';
import { euro } from '../../../../test/seasons.ts';
import { LiveSeasons } from './live-seasons.client.tsx';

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

describe('the live seasons', () => {
  it('ask for the page again on each change, and after a gap, and show nothing', async () => {
    const container = await render(<LiveSeasons />);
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
