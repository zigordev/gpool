import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the start of every page', () => {
  it('makes a refresh that gets lost go out again once the app answers', async () => {
    const send = vi
      .fn<typeof fetch>(async () => new Response('the picks'))
      .mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const location = new URL('http://gpool.localhost/p/k7qp4dxm/picks');
    vi.stubGlobal('window', Object.assign(new EventTarget(), { fetch: send, location }));

    await import('./instrumentation-client.ts');
    const answer = await window.fetch('/p/k7qp4dxm/picks?_rsc=1a2b', { headers: { rsc: '1' } });

    expect(await answer.text()).toBe('the picks');
    expect(send.mock.calls.map(([asked]) => asked)).toEqual([
      '/p/k7qp4dxm/picks?_rsc=1a2b',
      '/health',
      '/p/k7qp4dxm/picks?_rsc=1a2b',
    ]);
  });
});
