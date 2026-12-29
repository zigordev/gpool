import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { testLocale } from '../../../../test/locale.ts';
import { family, firstMembers, office, officeMade, openSeasons } from '../../../../test/pools.ts';
import { asHtml, textsIn } from '../../../../test/texts.ts';
import { messagesOf } from '../../../i18n/messages.ts';
import type { PoolChange } from '../../../lib/pools.ts';

const auth = vi.hoisted(() => ({
  requireUser: vi.fn(async (_returnTo: string) => {}),
  signedInUser: vi.fn(async (): Promise<unknown> => ({ name: 'Ada Lovelace' })),
}));
const log = vi.hoisted(() => ({ warn: vi.fn() }));

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ cookie: 'gpool.session_token=abc' }),
}));
vi.mock('../../../lib/auth.ts', () => auth);
vi.mock('../../../lib/logger.ts', () => ({ getLogger: () => log }));
vi.mock('../../../lib/config.ts', () => ({
  getConfig: () => ({ API_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}` }),
}));

const poolsPath = '/api/v1/pools';
const seasonsPath = '/api/v1/open-seasons';
const membersPath = `/api/v1/pools/${office.id}/members`;
const changesPath = `/api/v1/pools/${office.id}/changes`;

let server: Server;
let answers: Map<string, unknown>;
let asked: (string | undefined)[];
const t = textsIn('en');

beforeEach(async () => {
  asked = [];
  answers = new Map<string, unknown>([
    [poolsPath, { items: [office, family] }],
    [seasonsPath, { items: openSeasons }],
    [membersPath, { items: firstMembers }],
    [changesPath, { items: [officeMade] }],
  ]);
  server = createServer(({ url = '' }, response) => {
    asked.push(url);
    const body = answers.get(new URL(url, 'http://stand-in').pathname) ?? 503;
    const status = typeof body === 'number' ? body : 200;
    response.writeHead(status, { 'content-type': 'application/json' });
    response.end(JSON.stringify(body));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
});

afterEach(async () => {
  await new Promise((resolve) => server.close(resolve));
  vi.useRealTimers();
  vi.clearAllMocks();
});

function render(page: ReactNode, timeZone = 'UTC'): string {
  const locale = testLocale.current;
  return renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={messagesOf(locale)} timeZone={timeZone}>
      <QueryClientProvider client={new QueryClient()}>{page}</QueryClientProvider>
    </NextIntlClientProvider>
  );
}

function linksIn(html: string): string[] {
  return [...html.matchAll(/<a [^>]*href="([^"]+)"/g)].map(([, href]) => href ?? '');
}

function textOf(html: string): string {
  return html
    .replaceAll(/<[^>]+>/g, ' ')
    .replaceAll(/\s+/g, ' ')
    .trim();
}

const params = { params: Promise.resolve({ pool: office.shortId }) };

describe('your pools', () => {
  async function list(): Promise<string> {
    const { default: Pools } = await import('./page.tsx');
    return render(await Pools());
  }

  it('show each one with its competition, its members and whether you are an admin', async () => {
    const html = await list();

    expect(auth.requireUser).toHaveBeenCalledWith('/pools');
    expect(asked).toEqual(['/api/v1/pools?limit=100']);
    expect(linksIn(html)).toEqual(['/pools/new', '/p/k7qp4dxm', '/p/m3t8wz2c']);
    expect(textOf(html)).toContain('Office pool European Championship 2028 · 8 members Admin');
    expect(textOf(html)).toContain('La familia del domingo First Division 2028-29 · One member');
    expect(html.match(/ds-pill/g)).toHaveLength(1);
  });

  it('lead someone without one to making the first, in Spanish too', async () => {
    testLocale.current = 'es';
    answers.set(poolsPath, { items: [] });
    const spanish = textsIn('es');

    const html = await list();

    expect(html).toContain(asHtml(spanish('pools.emptyTitle')));
    expect(html).toContain(asHtml(spanish('pools.emptyText')));
    expect(linksIn(html)).toEqual(['/es/pools/new']);
  });

  it('never look like none while the API cannot say', async () => {
    answers.set(poolsPath, 503);

    await expect(list()).rejects.toThrow('the API answered 503 for the pools');
  });
});

describe('making a pool', () => {
  async function form(): Promise<string> {
    const { default: NewPool } = await import('./new/page.tsx');
    return render(await NewPool());
  }

  it('offers every open competition, with the newest one chosen', async () => {
    const html = await form();

    expect(auth.requireUser).toHaveBeenCalledWith('/pools/new');
    expect(asked).toEqual(['/api/v1/open-seasons?limit=100']);
    expect(linksIn(html)).toEqual(['/pools']);
    expect(html.match(/type="radio"/g)).toHaveLength(2);
    expect(html.match(/<input[^>]* checked=""[^>]*>/g)?.join()).toContain(openSeasons[0]?.id);
    expect(textOf(html)).toContain('European Championship 2028 First Division 2028-29');
  });

  it('says so while no competition has a match left to play', async () => {
    answers.set(seasonsPath, { items: [] });

    const html = await form();

    expect(html).toContain(asHtml(t('poolForm.emptyTitle')));
    expect(html).not.toContain('<form');
  });
});

describe("a pool's own page", () => {
  async function show(): Promise<string> {
    const { default: PoolPage } = await import('../p/[pool]/page.tsx');
    return render(await PoolPage(params));
  }

  it('shows who is in it, and what happened last', async () => {
    const html = await show();

    expect(auth.requireUser).toHaveBeenCalledWith('/p/k7qp4dxm');
    expect(asked).toContain(`${membersPath}?limit=6`);
    expect(asked).toContain(`${changesPath}?limit=3`);
    expect(textOf(html)).toContain('Pool Office pool · European Championship 2028');
    expect(html).toContain('<h2>8 members</h2>');
    expect(html).toContain(
      'aria-label="Ada Lovelace, Ben Carter, Cleo Duarte, Dani Etxeberria, Eva Sanz, and Fay Oduya"'
    );
    expect(textOf(html)).toContain(t('pool.others', { count: 2 }));
    expect(textOf(html)).toContain('Ada Lovelace made the pool.');
    expect(linksIn(html)).toEqual(['/p/k7qp4dxm/history']);
  });

  it('counts nobody twice while it shows them all', async () => {
    answers.set(poolsPath, { items: [{ ...office, memberCount: 1 }] });
    answers.set(membersPath, { items: firstMembers.slice(0, 1) });

    const html = await show();

    expect(html).toContain('<h2>One member</h2>');
    expect(html).toContain('aria-label="Ada Lovelace"');
    expect(textOf(html)).not.toMatch(/and \d+ more/);
  });
});

describe('the history of a pool', () => {
  async function show(search: { readonly cursor?: string } = {}, zone?: string): Promise<string> {
    const { default: History } = await import('../p/[pool]/history/page.tsx');
    return render(await History({ ...params, searchParams: Promise.resolve(search) }), zone);
  }

  it('shows each change with its time, and with its year once that year is over', async () => {
    vi.useFakeTimers({ now: Date.parse('2027-01-02T08:00:00.000Z'), toFake: ['Date'] });
    const later: PoolChange = { ...officeMade, id: family.id, createdAt: '2026-12-31T23:30:00Z' };
    answers.set(changesPath, { items: [later, officeMade], nextCursor: 'a+b' });

    const html = await show({}, 'Europe/Madrid');

    expect(auth.requireUser).toHaveBeenCalledWith('/p/k7qp4dxm/history');
    expect(asked).toContain(`${changesPath}?limit=50`);
    expect(textOf(html)).toContain('Jan 1, 00:30 Ada Lovelace made the pool.');
    expect(textOf(html)).toContain('Dec 28, 2026, 22:00 Ada Lovelace made the pool.');
    expect(linksIn(html)).toEqual(['/p/k7qp4dxm', '/p/k7qp4dxm/history?cursor=a%2Bb']);
    expect(textOf(html)).toContain(t('history.older'));
  });

  it('answers 404 to a cursor that the API does not know', async () => {
    answers.set(changesPath, 400);

    await expect(show({ cursor: 'nonsense' })).rejects.toHaveProperty(
      'digest',
      'NEXT_HTTP_ERROR_FALLBACK;404'
    );
  });

  it('goes on from a cursor, and names nobody whose account is gone, in Spanish too', async () => {
    testLocale.current = 'es';
    answers.set(changesPath, { items: [{ ...officeMade, by: null }] });

    const html = await show({ cursor: 'older' });

    expect(asked).toContain(`${changesPath}?limit=50&cursor=older`);
    expect(html).toContain(asHtml(textsIn('es')('history.poolMadeBySomeone')));
    expect(linksIn(html)).toEqual(['/es/p/k7qp4dxm']);
  });
});

describe('the places of a pool', () => {
  it.each(['matches', 'picks', 'standings'] as const)(
    'say what will come to %s, and in which pool',
    async (place) => {
      const { default: Place } = await import(`../p/[pool]/${place}/page.tsx`);

      const html = render(await Place(params));

      expect(auth.requireUser).toHaveBeenCalledWith(`/p/k7qp4dxm/${place}`);
      expect(html).toContain(`>${asHtml(t(`nav.${place}`))}</h1>`);
      expect(textOf(html)).toContain('Office pool · European Championship 2028');
      expect(html).toContain(asHtml(t(`places.${place}`)));
    }
  );

  it('answer 404 to someone who is not in the pool', async () => {
    const { default: Matches } = await import('../p/[pool]/matches/page.tsx');
    answers.set(poolsPath, { items: [family] });

    await expect(Matches(params)).rejects.toHaveProperty('digest', 'NEXT_HTTP_ERROR_FALLBACK;404');
  });
});
