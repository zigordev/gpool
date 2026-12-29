import { afterEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { cleanup, render } from '../../test/render.tsx';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.documentElement.removeAttribute('lang');
});

describe('browserApi', () => {
  it("asks the API at the page's own address and in its language, and hands over the answer", async () => {
    const seen: (string | null)[] = [];
    vi.stubGlobal('fetch', async (request: Request) => {
      seen.push(request.url, request.headers.get('accept-language'));
      return Response.json({ name: 'Ada Lovelace' });
    });
    document.documentElement.lang = 'es';
    const { browserApi } = await import('./browser-api.ts');
    function Name() {
      return <p>{browserApi.useQuery('get', '/api/v1/me').data?.name}</p>;
    }

    await render(<Name />);

    await expect.element(page.getByText('Ada Lovelace')).toBeVisible();
    expect(seen).toEqual([new URL('/api/v1/me', window.location.origin).href, 'es']);
  });
});
