import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { family, office } from '../../../../../../test/pools.ts';

interface Around {
  readonly children: ReactNode;
}

const api = vi.hoisted(() => ({ signedInPools: vi.fn(async (): Promise<unknown[]> => []) }));

vi.mock('../../../../../lib/pools-api.ts', () => api);
vi.mock('../../own-time-zone.client.tsx', () => ({ OwnTimeZone: () => <i>own times</i> }));
vi.mock('./bracket-saver.client.tsx', () => ({
  BracketSaver: ({ poolId, children }: Around & { readonly poolId: string }) => (
    <section title={`bracket of ${poolId}`}>{children}</section>
  ),
}));
vi.mock('./live-pool.client.tsx', () => ({
  LivePool: ({ pool, children }: Around & { readonly pool: object }) => (
    <section title={`live ${Object.values(pool).join(' ')}`}>{children}</section>
  ),
}));
vi.mock('./pick-saver.client.tsx', () => ({
  PickSaver: ({ poolId, children }: Around & { readonly poolId: string }) => (
    <section title={`picks of ${poolId}`}>{children}</section>
  ),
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
  it("keeps a member's pages live and in their own time zone, saves their picks, and remembers the pool", async () => {
    api.signedInPools.mockResolvedValue([family, office]);

    const bracket = `<section title="bracket of ${office.id}"><p>the page</p></section>`;
    const around = `<section title="picks of ${office.id}">${bracket}</section>`;
    expect(await show()).toBe(
      `<section title="live ${office.id} ${office.name}"><i>own times</i><i>k7qp4dxm</i>${around}</section>`
    );
  });

  it('does none of it for anyone else', async () => {
    api.signedInPools.mockResolvedValue([family]);

    expect(await show()).toBe('<p>the page</p>');
  });
});
