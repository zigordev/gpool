import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  emptyBracket,
  halfBracket,
  locked,
  wholeBracket,
} from '../../../../../../../../test/brackets.ts';
import { testLocale, testTimeZone } from '../../../../../../../../test/locale.ts';
import { linksIn, titleIn } from '../../../../../../../../test/markup.tsx';
import { office } from '../../../../../../../../test/pools.ts';
import { asHtml, tabTitle, textsIn } from '../../../../../../../../test/texts.ts';
import { messagesOf } from '../../../../../../../i18n/messages.ts';
import type { BracketPicks, Pool } from '../../../../../../../lib/pools.ts';
import { Providers } from '../../../../providers.tsx';
import { BracketSaver } from '../../bracket-saver.client.tsx';
import type { LockWatchProps } from '../../lock-watch.client.tsx';
import BracketPage from './page.tsx';

const api = vi.hoisted(() => ({ bracketPicksOf: vi.fn(), requirePool: vi.fn() }));
const address = vi.hoisted(() => ({ search: '' }));

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(address.search),
}));
vi.mock('../../../../../../../lib/pools-api.ts', () => api);
vi.mock('../../lock-watch.client.tsx', () => ({
  LockWatch: ({ asOf, next }: LockWatchProps) => <data value={`${asOf} ${next}`} />,
}));

afterEach(() => {
  vi.clearAllMocks();
});

const { asOf, locksAt } = emptyBracket;

function render(page: ReactNode): string {
  const locale = testLocale.current;
  return renderToStaticMarkup(
    <NextIntlClientProvider
      locale={locale}
      messages={messagesOf(locale)}
      timeZone={testTimeZone.current}
    >
      <Providers>
        <BracketSaver poolId={office.id}>{page}</BracketSaver>
      </Providers>
    </NextIntlClientProvider>
  );
}

async function open(bracket: BracketPicks, round?: string, pool: Pool = office): Promise<string> {
  api.requirePool.mockResolvedValue(pool);
  api.bracketPicksOf.mockResolvedValue(bracket);
  address.search = round === undefined ? '' : `round=${round}`;
  return render(
    await BracketPage({
      params: Promise.resolve({ pool: pool.shortId }),
      searchParams: Promise.resolve(round === undefined ? {} : { round }),
    })
  );
}

function headingsIn(html: string): string[] {
  return [...html.matchAll(/<h([1-6])[^>]*>([^<]*)<\/h[1-6]>/g)].map(
    ([, level, text]) => `${level} ${text}`
  );
}

function currentLinksIn(html: string): string[] {
  return linksIn([...html.matchAll(/<a [^>]*aria-current="page"[^>]*>/g)].join(''));
}

function watchIn(html: string): string | undefined {
  return html.match(/<data value="([^"]*)"/)?.[1];
}

const groupHeadings = (word: string) => [...'ABCDEF'].map((name) => `3 ${word} ${name}`);

describe('the page of the bracket', () => {
  it('opens on the groups, under the way back to the picks, and says when it locks', async () => {
    const t = textsIn('en');

    const html = await open(halfBracket);

    expect(api.requirePool).toHaveBeenCalledWith('k7qp4dxm', '/picks/bracket');
    expect(api.bracketPicksOf).toHaveBeenCalledExactlyOnceWith(office.id);
    expect(titleIn(html)).toBe(tabTitle('en', t('bracket.title'), office.name));
    expect(headingsIn(html)).toEqual([
      `1 ${t('bracket.title')}`,
      `2 ${t('bracket.groups')}`,
      ...groupHeadings('Group'),
      '2 Best thirds',
      `2 ${t('bracket.yours')}`,
      `3 ${t('rounds.roundOf16')}`,
      `3 ${t('rounds.quarterFinals')}`,
      `3 ${t('rounds.semiFinals')}`,
      `3 ${t('rounds.final')}`,
      `3 ${t('rounds.thirdPlace')}`,
      `3 ${t('bracket.champion')}`,
    ]);
    const line = t('bracket.locks', { near: 'tomorrow', day: '', time: '16:00' });
    expect(html).toContain(asHtml(`${line} ${t('picks.how')}`));
    expect(watchIn(html)).toBe(`${asOf} ${locksAt}`);
    const page = '/p/k7qp4dxm/picks/bracket';
    const steps = [page, ...[2, 3, 4, 5].map((step) => `${page}?round=${step}`)];
    expect(linksIn(html)).toEqual(['/p/k7qp4dxm/picks', ...steps, `${page}?round=2`]);
    expect(currentLinksIn(html)).toEqual([page]);
  });

  it('shows the step of the address beside the whole bracket, in Spanish too', async () => {
    testLocale.current = 'es';
    testTimeZone.current = 'Asia/Kolkata';
    const t = textsIn('es');

    const html = await open(halfBracket, '5');

    expect(api.requirePool).toHaveBeenCalledWith('k7qp4dxm', '/picks/bracket?round=5');
    expect(headingsIn(html).slice(0, 5)).toEqual([
      `1 ${t('bracket.title')}`,
      `2 ${t('rounds.final')}`,
      `2 ${t('bracket.champion')}`,
      `2 ${t('rounds.thirdPlace')}`,
      `2 ${t('bracket.groups')}`,
    ]);
    expect(html).toContain(
      asHtml(t('bracket.locks', { near: 'tomorrow', day: '', time: '21:30' }))
    );
    const last = '/es/p/k7qp4dxm/picks/bracket?round=5';
    expect(linksIn(html).at(-1)).toBe(last);
    expect(currentLinksIn(html)).toEqual([last]);
  });

  it('names the one date of the pool when that is what locks it', async () => {
    const t = textsIn('en');
    const date = '2028-06-08T18:00:00.000Z';
    const pool: Pool = { ...office, picksLock: { at: 'date', date } };
    const line = t('locks.together', { count: 1, near: 'today', day: '', time: '18:00' });

    expect(await open({ ...halfBracket, locksAt: date }, undefined, pool)).toContain(asHtml(line));
    expect(await open(halfBracket, undefined, pool)).toContain(
      asHtml(t('bracket.locks', { near: 'tomorrow', day: '', time: '16:00' }))
    );
  });

  it('shows the tree before the groups once it has locked, and nothing to press', async () => {
    const t = textsIn('en');

    const html = await open(locked(wholeBracket));

    expect(headingsIn(html).filter((heading) => heading.startsWith('2 '))).toEqual([
      `2 ${t('bracket.yours')}`,
      `2 ${t('bracket.groups')}`,
      '2 Best thirds',
    ]);
    const line = t('bracket.locked', { near: 'other', day: 'Friday, June 9', time: '16:00' });
    expect(html).toContain(asHtml(line));
    expect(html).not.toContain(asHtml(t('picks.how')));
    expect(html).not.toContain('<button');
    expect(html).not.toContain('<input');
    expect(watchIn(html)).toBe('2028-06-14T16:00:00.000Z undefined');
  });

  it('says so while the tournament has no whole tree', async () => {
    const t = textsIn('en');

    const html = await open({ ...emptyBracket, tree: null, open: false });

    expect(headingsIn(html)).toEqual([`1 ${t('bracket.title')}`]);
    expect(html).toContain(asHtml(t('bracket.emptyTitle')));
    expect(linksIn(html)).toEqual(['/p/k7qp4dxm/picks']);
    expect(watchIn(html)).toBeUndefined();
  });

  it('is no page of a pool that does not play the bracket', async () => {
    const pool: Pool = { ...office, games: ['match_scores'] };

    await expect(open(halfBracket, undefined, pool)).rejects.toHaveProperty(
      'digest',
      'NEXT_HTTP_ERROR_FALLBACK;404'
    );
    expect(api.bracketPicksOf).not.toHaveBeenCalled();
  });

  it('says nothing about a moment while the first kick-off is not known', async () => {
    const t = textsIn('en');

    const html = await open({ ...emptyBracket, locksAt: null });

    expect(html).toContain(asHtml(t('picks.how')));
    expect(html).not.toContain('It locks');
    expect(watchIn(html)).toBe(`${asOf} undefined`);
  });
});
