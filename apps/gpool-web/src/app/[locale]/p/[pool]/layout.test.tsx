import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { family, office } from '../../../../../test/pools.ts';

const api = vi.hoisted(() => ({ signedInPools: vi.fn(async (): Promise<unknown[]> => []) }));

vi.mock('../../../../lib/pools-api.ts', () => api);
vi.mock('../../own-time-zone.client.tsx', () => ({ OwnTimeZone: () => <i>own times</i> }));
vi.mock('./live-pool.client.tsx', () => ({
  LivePool: ({ pool }: { readonly pool: object }) => <i>{Object.values(pool).join(' ')}</i>,
}));
vi.mock('./remember-pool.client.tsx', () => ({
  RememberPool: ({ shortId }: { readonly shortId: string }) => <i>{shortId}</i>,
}));

async function show(): Promise<string> {
  const { default: PoolLayout } = await import('./layout.tsx');
  const params = Promise.resolve({ pool: office.shortId });
  return renderToStaticMarkup(await PoolLayout({ children: <p>the page</p>, params }));
}

describe('the layout of a pool', () => {
  it("keeps a member's pages live and in their own time zone, and remembers the pool", async () => {
    api.signedInPools.mockResolvedValue([family, office]);

    const live = `<i>${office.id} ${office.name}</i>`;
    expect(await show()).toBe(`<i>own times</i>${live}<i>k7qp4dxm</i><p>the page</p>`);
  });

  it('does none of it for anyone else', async () => {
    api.signedInPools.mockResolvedValue([family]);

    expect(await show()).toBe('<p>the page</p>');
  });
});
