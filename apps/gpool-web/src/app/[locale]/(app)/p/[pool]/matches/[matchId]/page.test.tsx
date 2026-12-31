import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { testLocale, testTimeZone } from '../../../../../../../../test/locale.ts';
import { titleIn } from '../../../../../../../../test/markup.tsx';
import {
  missingMatch,
  officeRounds,
  openMatch,
  playedMatch,
  startedMatch,
  waitingMatch,
} from '../../../../../../../../test/picks.ts';
import { classic, office } from '../../../../../../../../test/pools.ts';
import { asHtml, rulesInShort, tabTitle, textsIn } from '../../../../../../../../test/texts.ts';
import { messagesOf } from '../../../../../../../i18n/messages.ts';
import type { PoolMatch } from '../../../../../../../lib/pools.ts';
import { Providers } from '../../../../providers.tsx';
import type { LockWatchProps } from '../../lock-watch.client.tsx';
import MatchPage from './page.tsx';

const api = vi.hoisted(() => ({
  requirePool: vi.fn(),
  matchOf: vi.fn(),
  roundsOf: vi.fn(),
  rulesOf: vi.fn(),
}));

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('../../../../../../../lib/pools-api.ts', () => api);
vi.mock('../../lock-watch.client.tsx', () => ({
  LockWatch: ({ asOf, next }: LockWatchProps) => <data value={`${asOf} ${next}`} />,
}));

afterEach(() => {
  vi.clearAllMocks();
});

const t = textsIn('en');
const todayAt = (time: string) => ({ near: 'today', day: '', time });

async function open(match: PoolMatch | undefined, id = match?.id ?? 'gone'): Promise<string> {
  api.requirePool.mockResolvedValue(office);
  api.matchOf.mockResolvedValue(match);
  api.roundsOf.mockResolvedValue(officeRounds);
  api.rulesOf.mockResolvedValue(classic);
  const params = Promise.resolve({ pool: office.shortId, matchId: id });
  return render(await MatchPage({ params }));
}

function render(page: ReactNode): string {
  const locale = testLocale.current;
  return renderToStaticMarkup(
    <NextIntlClientProvider
      locale={locale}
      messages={messagesOf(locale)}
      timeZone={testTimeZone.current}
    >
      <Providers>{page}</Providers>
    </NextIntlClientProvider>
  );
}

function textsOf(html: string): string[] {
  return [...html.matchAll(/>([^<]+)</g)].map(([, text]) => (text ?? '').trim()).filter(Boolean);
}

function headIn(html: string): string[] {
  const [, ...inside] = html.match(/<h1[^>]*>(.*?)<\/h1><p[^>]*>(.*?)<\/p>/) ?? [];
  return inside.map((part) => textsOf(`>${part}<`).join(' '));
}

function sectionOf(html: string, title: string): string {
  const [, inside = ''] = html.split(`>${asHtml(title)}</h2>`);
  return inside.split('</section>')[0] ?? '';
}

function crumbsIn(html: string): string[] {
  const links = html.matchAll(
    /<a class="ds-breadcrumbs__link" href="([^"]+)".*?<span[^>]*>([^<]*)/g
  );
  return [...links].map(([, href, text]) => `${text} ${href}`);
}

function peopleIn(html: string): string[] {
  const [, ...rows] = html.split('<li class="ds-list__item">');
  return rows.map((row) => textsOf(row).join(' | '));
}

describe('the page of one match', () => {
  it('shows a finished one with its score, your points and the rule that brought them', async () => {
    const html = await open(playedMatch);

    expect(api.requirePool).toHaveBeenCalledWith('k7qp4dxm', `/matches/${playedMatch.id}`);
    expect(api.matchOf).toHaveBeenCalledWith(office.id, playedMatch.id);
    const first = t('rounds.matchday', { number: 1 });
    expect(titleIn(html)).toBe(tabTitle('en', 'Spain – Portugal', first, office.name));
    expect(headIn(html)).toEqual([
      'Spain 2–1 Portugal',
      `${t('days.yesterday')}, 16:00 · ${t('matches.finished')}`,
    ]);
    expect(crumbsIn(html)).toEqual([
      `${t('nav.matches')} /p/k7qp4dxm/matches`,
      `${t('rounds.matchday', { number: 1 })} /p/k7qp4dxm/matches?round=1`,
    ]);
    expect(html).toContain('aria-current="page">Spain – Portugal<');
    expect(textsOf(sectionOf(html, t('matches.yours')))).toEqual([
      '2–1',
      '+10',
      t('rules.exactScore'),
    ]);
    expect(html).toContain(
      asHtml(rulesInShort('en', { exactScoreInShort: 10, outcomeInShort: 5 }))
    );
    expect(html).toContain('href="/p/k7qp4dxm/rules"');
    expect(html).toContain(`<data value="${playedMatch.asOf} undefined"`);
  });

  it("shows everyone's picks after the start, how they are spread and what each one brought", async () => {
    const everyone = sectionOf(await open(playedMatch), t('matches.everyone'));

    expect(textsOf(everyone.split('<ul class="ds-list">')[0] ?? '')).toEqual([
      t('matches.wins', { team: 'Spain' }),
      '60%',
      t('matches.draw'),
      '20%',
      t('matches.wins', { team: 'Portugal' }),
      '20%',
      t('matches.pickedBy', { count: 2, home: 2, away: 1 }),
    ]);
    expect(peopleIn(everyone)).toEqual([
      `${t('members.you', { name: 'Ada Lovelace' })} | ${t('matches.picked', { home: 2, away: 1 })} | +10`,
      `Cleo Duarte | ${t('matches.picked', { home: 2, away: 1 })} | +10`,
      `Ben Carter | ${t('matches.picked', { home: 1, away: 0 })} | +5`,
      `Dani Etxeberria | ${t('matches.picked', { home: 1, away: 1 })} | 0`,
      `Eva Sanz | ${t('matches.picked', { home: 0, away: 2 })} | 0`,
      `Fay Oduya | ${t('matches.noPick')} | 0`,
    ]);
    expect(everyone.match(/aria-current="true"/g)).toHaveLength(1);
  });

  it('leads from each pick to the round of that person', async () => {
    const pagesIn = (html: string) =>
      [...sectionOf(html, t('matches.everyone')).matchAll(/ href="([^"]+)"/g)].map(
        ([, href]) => href
      );

    expect(pagesIn(await open(playedMatch))).toEqual(
      playedMatch.picks?.map(({ id }) => `/p/k7qp4dxm/standings/${id}?round=1`)
    );
    expect(pagesIn(await open(startedMatch))).toEqual(
      startedMatch.picks?.map(({ id }) => `/p/k7qp4dxm/standings/${id}`)
    );
  });

  it('shows a started one without points, which only the result brings', async () => {
    const html = await open(startedMatch);

    expect(headIn(html)).toEqual([
      'Italy – Albania',
      `${t('days.today')}, 13:00 · ${t('matches.started')}`,
    ]);
    expect(textsOf(sectionOf(html, t('matches.yours')))).toEqual(['2–0', t('picks.locked')]);
    const everyone = sectionOf(html, t('matches.everyone'));
    expect(textsOf(everyone.split('<ul class="ds-list">')[0] ?? '')).toEqual([
      t('matches.wins', { team: 'Italy' }),
      '67%',
      t('matches.draw'),
      '33%',
      t('matches.wins', { team: 'Albania' }),
      '0%',
    ]);
    expect(peopleIn(everyone)[1]).toBe(`Ben Carter | ${t('matches.picked', { home: 1, away: 0 })}`);
    expect(peopleIn(everyone)[3]).toBe(`Dani Etxeberria | ${t('matches.noPick')}`);
  });

  it.each([
    [
      'with your pick',
      openMatch,
      ['2–1', t('matches.change'), t('matches.changeUntil', todayAt('19:00'))],
    ],
    [
      'without one',
      missingMatch,
      [t('matches.noPick'), t('matches.pick'), t('matches.pickUntil', todayAt('19:00'))],
    ],
  ])('keeps the picks of the others hidden before the start, %s', async (_what, match, yours) => {
    const html = await open(match);

    expect(headIn(html)[1]).toBe(`${t('days.today')}, 19:00`);
    const own = sectionOf(html, t('matches.yours'));
    expect(textsOf(own)).toEqual(yours);
    expect(own).toContain('href="/p/k7qp4dxm/picks"');
    const everyone = sectionOf(html, t('matches.everyone'));
    expect(everyone).toContain(asHtml(t('matches.hiddenTitle', todayAt('19:00'))));
    expect(everyone).toContain(asHtml(t('matches.hiddenText')));
    expect(everyone).not.toContain('ds-list');
    expect(html).toContain(`<data value="${match.asOf} ${match.locksAt}"`);
    expect(crumbsIn(html)[1]).toBe(`${t('rounds.matchday', { number: 2 })} /p/k7qp4dxm/matches`);
  });

  it('names the match on the button that leads to the pick', async () => {
    expect(await open(openMatch)).toContain(
      `aria-label="${t('matches.changeMatch', { match: 'Spain – Portugal' })}"`
    );
    expect(await open(missingMatch)).toContain(
      `aria-label="${t('matches.pickMatch', { match: 'Croatia – Hungary' })}"`
    );
  });

  it('asks for no pick while a team is unknown', async () => {
    const html = await open(waitingMatch);

    expect(headIn(html)).toEqual([`Poland – ${t('match.open')}`, 'Sunday, June 18, 16:00']);
    const lock = { near: 'other', day: 'Sunday, June 18', time: '16:00' };
    expect(textsOf(sectionOf(html, t('matches.yours')))).toEqual([t('matches.teamsFirst', lock)]);
    expect(html).toContain(asHtml(t('matches.hiddenTitle', lock)));
  });

  it('says where a team comes from while it is unknown, and which match that was', async () => {
    const inTree = { number: 41, homeTeam: null, homeOrigin: 'W37', awayOrigin: '1A' };

    const html = await open({ ...waitingMatch, ...inTree });

    const title = 'Winner of match 37 – 1st in group A';
    expect(headIn(html)).toEqual([title, 'Sunday, June 18, 16:00 · Match 41']);
    expect(html).toContain(`aria-current="page">${title}<`);
  });

  it('names the moment its picks lock when that comes before the kick-off', async () => {
    const locksAt = '2028-06-14T18:00:00.000Z';

    const html = await open({ ...openMatch, locksAt });

    expect(headIn(html)[1]).toBe(`${t('days.today')}, 19:00`);
    expect(sectionOf(html, t('matches.yours'))).toContain(
      asHtml(t('matches.changeUntil', todayAt('18:00')))
    );
    expect(html).toContain(asHtml(t('matches.hiddenTitle', todayAt('18:00'))));
    expect(html).toContain(`<data value="${openMatch.asOf} ${locksAt}"`);
  });

  it("shows everyone's picks once they are locked, also before the match starts", async () => {
    const locked = { open: false, locksAt: '2028-06-14T15:00:00.000Z', picks: startedMatch.picks };

    const html = await open({ ...openMatch, ...locked });

    expect(headIn(html)[1]).toBe(`${t('days.today')}, 19:00`);
    expect(textsOf(sectionOf(html, t('matches.yours')))).toEqual(['2–1', t('picks.locked')]);
    expect(peopleIn(sectionOf(html, t('matches.everyone')))).toHaveLength(6);
    expect(html).toContain(`<data value="${openMatch.asOf} ${openMatch.kickOff}"`);
  });

  it('shows who is in the pool when a match has started without its teams or a pick', async () => {
    const picks = (startedMatch.picks ?? []).map((one) => ({ ...one, pick: null }));

    const unknown = await open({ ...startedMatch, homeTeam: null, awayTeam: null, picks });
    const unpicked = await open({ ...startedMatch, picks });

    for (const html of [unknown, unpicked]) {
      const everyone = sectionOf(html, t('matches.everyone'));
      expect(everyone).not.toContain('<meter');
      expect(peopleIn(everyone)).toHaveLength(6);
    }
  });

  it('speaks Spanish, by the clock of the person', async () => {
    testLocale.current = 'es';
    testTimeZone.current = 'Asia/Kolkata';
    const spanish = textsIn('es');

    const html = await open(playedMatch);

    expect(headIn(html)).toEqual([
      'España 2–1 Portugal',
      `${spanish('days.yesterday')}, 21:30 · ${spanish('matches.finished')}`,
    ]);
    expect(sectionOf(html, spanish('matches.everyone'))).toContain(
      asHtml(spanish('matches.wins', { team: 'España' }))
    );
    expect(crumbsIn(html)[1]).toContain('/es/p/k7qp4dxm/matches?round=1');
  });

  it('leads back to the matches when there is no such match in the pool', async () => {
    await expect(open(undefined, 'a/b')).rejects.toMatchObject({
      digest: expect.stringContaining(';/p/k7qp4dxm/matches;'),
    });
    expect(api.requirePool).toHaveBeenCalledWith('k7qp4dxm', '/matches/a%2Fb');
  });
});
