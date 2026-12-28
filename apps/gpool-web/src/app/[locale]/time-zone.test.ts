import { afterEach, describe, expect, it, vi } from 'vitest';
import { setTimeZone } from './time-zone.ts';

const jar = vi.hoisted(() => ({ set: vi.fn() }));

vi.mock('next/headers', () => ({ cookies: async () => jar }));

afterEach(() => {
  jar.set.mockClear();
});

describe('the time zone of the browser', () => {
  it('stays in a cookie for a year, which the pages read on the next render', async () => {
    await setTimeZone('Europe/Madrid');

    expect(jar.set).toHaveBeenCalledWith('gpool.time-zone', 'Europe/Madrid', {
      path: '/',
      maxAge: 31_536_000,
      sameSite: 'lax',
      httpOnly: true,
    });
  });

  it('stays out of it when the server does not know it', async () => {
    await setTimeZone('Mars/Olympus');
    await setTimeZone(undefined);

    expect(jar.set).not.toHaveBeenCalled();
  });
});
