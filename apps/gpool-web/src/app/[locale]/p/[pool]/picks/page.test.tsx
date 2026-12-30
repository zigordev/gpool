import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { testLocale, testTimeZone } from '../../../../../../test/locale.ts';
import {
  familyRounds,
  officeNextRound,
  officeRound,
  officeRounds,
} from '../../../../../../test/picks.ts';
import { classic, family, fourThreeTwo, office } from '../../../../../../test/pools.ts';
import { asHtml, textsIn } from '../../../../../../test/texts.ts';
import { messagesOf } from '../../../../../i18n/messages.ts';
import type { PoolRound, PoolRoundDetail } from '../../../../../lib/pools.ts';
import { Providers } from '../../../providers.tsx';
import { PickSaver } from '../pick-saver.client.tsx';
import Picks from './page.tsx';

const api = vi.hoisted(() => ({
  requirePool: vi.fn(),
  roundsOf: vi.fn(),
  roundOf: vi.fn(),
  rulesOf: vi.fn(),
}));

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('../../../../../lib/pools-api.ts', () => api);

afterEach(() => {
  vi.clearAllMocks();
});

function answerForOffice(round: PoolRoundDetail, rounds: readonly PoolRound[] = officeRounds) {
  api.requirePool.mockResolvedValue(office);
  api.roundsOf.mockResolvedValue(rounds);
  api.roundOf.mockResolvedValue(round);
  api.rulesOf.mockResolvedValue(classic);
}

function render(page: ReactNode): string {
  const locale = testLocale.current;
  return renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={messagesOf(locale)} timeZone="UTC">
      <Providers>
        <PickSaver poolId={office.id}>{page}</PickSaver>
      </Providers>
    </NextIntlClientProvider>
  );
}

async function open(round?: string): Promise<string> {
  return render(
    await Picks({
      params: Promise.resolve({ pool: office.shortId }),
      searchParams: Promise.resolve(round === undefined ? {} : { round }),
    })
  );
}

function linksIn(html: string): string[] {
  return [...html.matchAll(/<a [^>]*href="([^"]+)"/g)].map(([, href]) => href ?? '');
}

function headingsIn(html: string): string[] {
  return [...html.matchAll(/<h[1-6][^>]*>(.*?)<\/h[1-6]>/g)].map(([, text]) =>
    (text ?? '').replaceAll(/<[^>]+>/g, '')
  );
}

function cardsIn(html: string): string[] {
  return [...html.matchAll(/<span>(\d\d:\d\d)<\/span>.*?<fieldset [^>]*aria-label="([^"]+)"/g)].map(
    ([, time, match]) => `${time} ${match}`
  );
}

describe('the page of the picks', () => {
  it('shows the current round day by day, without what takes no pick, and the way to the next round', async () => {
    answerForOffice(officeRound);
    const t = textsIn('en');

    const html = await open();

    expect(api.requirePool).toHaveBeenCalledWith('k7qp4dxm', '/picks');
    expect(api.roundsOf).toHaveBeenCalledWith(office.id);
    expect(api.roundOf).toHaveBeenCalledExactlyOnceWith(office.id, officeRound.id);
    expect(headingsIn(html)).toEqual([
      t('nav.picks'),
      t('rounds.matchday', { number: 2 }),
      t('picks.today'),
      t('picks.tomorrow'),
      'Saturday, June 17',
      t('rules.title'),
    ]);
    expect(cardsIn(html)).toEqual([
      '19:00 Spain – Portugal',
      '19:00 Croatia – Hungary',
      '19:00 Germany – Bosnia and Herzegovina',
      '16:00 Denmark – Scotland',
    ]);
    expect(html).toContain(asHtml(t('picks.missing', { count: 3 })));
    expect(html).not.toContain('Italy');
    expect(html).not.toContain('Poland');
    expect(html).toContain(`<nav class="`);
    expect(html).toContain(`aria-label="${asHtml(t('picks.rounds'))}"`);
    expect(linksIn(html)).toEqual(['/p/k7qp4dxm/picks?round=3', '/p/k7qp4dxm/rules']);
    expect(html).toContain(asHtml(t('rounds.matchday', { number: 3 })));
  });

  it("names the days and the times by the person's own clock, in Spanish too", async () => {
    testLocale.current = 'es';
    testTimeZone.current = 'Asia/Kolkata';
    answerForOffice(officeRound);
    const t = textsIn('es');

    const html = await open();

    expect(headingsIn(html).slice(2, 5)).toEqual([
      t('picks.tomorrow'),
      'Viernes, 16 de junio',
      'Sábado, 17 de junio',
    ]);
    expect(cardsIn(html)).toEqual([
      '00:30 España – Portugal',
      '00:30 Croacia – Hungría',
      '00:30 Alemania – Bosnia y Herzegovina',
      '21:30 Dinamarca – Escocia',
    ]);
    expect(linksIn(html)).toEqual(['/es/p/k7qp4dxm/picks?round=3', '/es/p/k7qp4dxm/rules']);
  });

  it('shows the round in the address, names the year when it is another one, and leads back', async () => {
    answerForOffice(officeNextRound);
    const t = textsIn('en');

    const html = await open('3');

    expect(api.requirePool).toHaveBeenCalledWith('k7qp4dxm', '/picks?round=3');
    expect(api.roundOf).toHaveBeenCalledExactlyOnceWith(office.id, officeNextRound.id);
    expect(headingsIn(html).slice(1, 3)).toEqual([
      t('rounds.matchday', { number: 3 }),
      'Tuesday, January 2, 2029',
    ]);
    expect(linksIn(html)).toEqual(['/p/k7qp4dxm/picks', '/p/k7qp4dxm/rules']);
  });

  it('says so for a round that takes no picks, and leads on to the one that does', async () => {
    const [first] = officeRounds as [PoolRound];
    answerForOffice({ ...officeRound, ...first, matches: [] });
    const t = textsIn('en');

    const html = await open('1');

    expect(headingsIn(html)).toEqual([
      t('nav.picks'),
      t('rounds.matchday', { number: 1 }),
      t('rules.title'),
    ]);
    expect(html).toContain(asHtml(t('picks.emptyTitle')));
    expect(html).not.toContain(asHtml(t('picks.how')));
    expect(linksIn(html)).toEqual(['/p/k7qp4dxm/picks', '/p/k7qp4dxm/rules']);
  });

  it('says so while no round takes a pick, without asking for one', async () => {
    api.requirePool.mockResolvedValue(family);
    api.roundsOf.mockResolvedValue(familyRounds);
    api.rulesOf.mockResolvedValue(fourThreeTwo);
    const t = textsIn('en');

    const html = await open();

    expect(api.roundOf).not.toHaveBeenCalled();
    expect(headingsIn(html)).toEqual([t('nav.picks'), t('rules.title')]);
    expect(html).toContain(asHtml(t('picks.emptyTitle')));
    expect(html).not.toContain('<nav');
    expect(linksIn(html)).toEqual(['/p/m3t8wz2c/rules']);
  });
});
