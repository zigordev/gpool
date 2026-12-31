import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '../../../../../../test/render.tsx';
import { RememberPool } from './remember-pool.client.tsx';

afterEach(async () => {
  cleanup();
  vi.unstubAllGlobals();
  await cookieStore.delete('gpool.last-pool');
});

describe('the pool that was open last', () => {
  it('is kept in a cookie for a year, and shows nothing', async () => {
    const container = await render(<RememberPool shortId="k7qp4dxm" />);

    expect(container.innerHTML).toBe('');
    await vi.waitFor(async () =>
      expect(await cookieStore.get('gpool.last-pool')).toMatchObject({ value: 'k7qp4dxm' })
    );
  });

  it('is not kept in a browser that does not let a page keep it, and the page goes on', async () => {
    vi.stubGlobal('cookieStore', { set: vi.fn(async () => Promise.reject(new Error('blocked'))) });
    await render(<RememberPool shortId="k7qp4dxm" />);

    vi.stubGlobal('cookieStore', undefined);
    await render(<RememberPool shortId="k7qp4dxm" />);

    vi.unstubAllGlobals();
    expect(await cookieStore.get('gpool.last-pool')).toBeNull();
  });
});
