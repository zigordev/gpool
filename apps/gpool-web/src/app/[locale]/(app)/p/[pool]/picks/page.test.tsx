import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  bracketWith,
  emptyBracket,
  halfBracket,
  wholeBracket,
} from '../../../../../../../test/brackets.ts';
import { testLocale, testTimeZone } from '../../../../../../../test/locale.ts';
import { titleIn } from '../../../../../../../test/markup.tsx';
import {
  familyRounds,
  lockedRounds,
  lockingAt,
  officeFirstRound,
  officeNextRound,
  officeRound,
  officeRounds,
  roundsDueTogether,
  tonight,
} from '../../../../../../../test/picks.ts';
import { classic, family, fourThreeTwo, office } from '../../../../../../../test/pools.ts';
import { asHtml, tabTitle, textsIn } from '../../../../../../../test/texts.ts';
import { messagesOf } from '../../../../../../i18n/messages.ts';
import type {
  BracketPicks,
  Pool,
  PoolRound,
  PoolRoundDetail,
} from '../../../../../../lib/pools.ts';
import { Providers } from '../../../providers.tsx';
import type { LockWatchProps } from '../lock-watch.client.tsx';
import { PickSaver } from '../pick-saver.client.tsx';
import Picks from './page.tsx';

const api = vi.hoisted(() => ({
  bracketPicksOf: vi.fn(),
  requirePool: vi.fn(),
  roundsOf: vi.fn(),
  roundOf: vi.fn(),
  rulesOf: vi.fn(),
}));

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('../../../../../../lib/pools-api.ts', () => api);
vi.mock('../lock-watch.client.tsx', () => ({
  LockWatch: ({ asOf, next }: LockWatchProps) => <data value={`${asOf} ${next}`} />,
}));

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

const { asOf } = officeRound;
const noBracket: BracketPicks = { asOf, locksAt: null, open: false, tree: null };

interface Answers {
  readonly bracket?: BracketPicks;
  readonly pool?: Pool;
  readonly rounds?: readonly PoolRound[];
  readonly details?: readonly PoolRoundDetail[];
}

function answerForOffice(answers: Answers = {}): void {
  const { pool = office, rounds = officeRounds } = answers;
  const { details = [officeFirstRound, officeRound, officeNextRound] } = answers;
  api.bracketPicksOf.mockResolvedValue(answers.bracket ?? noBracket);
  api.requirePool.mockResolvedValue(pool);
  api.roundsOf.mockResolvedValue(rounds);
  api.roundOf.mockImplementation(async (_poolId: string, id: string) =>
    details.find((round) => round.id === id)
  );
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
  return [...html.matchAll(/<h[1-6][^>]*>([^<]*)<\/h[1-6]>/g)].map(([, text]) => text ?? '');
}

function textsOf(html: string): string[] {
  return [...html.matchAll(/>([^<]+)</g)].map(([, text]) => (text ?? '').trim()).filter(Boolean);
}

function alertIn(html: string) {
  const [, inside] = html.match(/<div class="ds-alert".*?>(.*?<\/a>)/) ?? [];
  return inside === undefined
    ? undefined
    : { says: textsOf(inside), leadsTo: inside.match(/href="([^"]*)"/)?.[1] };
}

function watchIn(html: string): string | undefined {
  return html.match(/<data value="([^"]*)"/)?.[1];
}

function cardsIn(html: string): string[] {
  return [...html.matchAll(/<span>(\d\d:\d\d)<\/span>.*?<fieldset [^>]*aria-label="([^"]+)"/g)].map(
    ([, time, match]) => `${time} ${match}`
  );
}

describe('the page of the picks', () => {
  it('shows the current round day by day, without what takes no pick, and the way to the next round', async () => {
    answerForOffice();
    const t = textsIn('en');

    const html = await open();

    expect(api.requirePool).toHaveBeenCalledWith('k7qp4dxm', '/picks');
    expect(api.roundsOf).toHaveBeenCalledWith(office.id);
    expect(api.roundOf).toHaveBeenCalledExactlyOnceWith(office.id, officeRound.id);
    expect(titleIn(html)).toBe(tabTitle('en', t('nav.picks'), office.name));
    expect(headingsIn(html)).toEqual([
      t('nav.picks'),
      t('rounds.matchday', { number: 2 }),
      t('days.today'),
      t('days.tomorrow'),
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
    expect(html).toContain(asHtml(`${t('locks.atKickOff')} ${t('picks.how')}`));
    expect(alertIn(html)).toBeUndefined();
    expect(watchIn(html)).toBe(`${asOf} ${tonight.locksAt}`);
    expect(html).not.toContain('Italy');
    expect(html).not.toContain('Poland');
    expect(html).toContain(`<nav aria-label="${asHtml(t('matches.rounds'))}"`);
    const third = '/p/k7qp4dxm/picks?round=3';
    expect(linksIn(html)).toEqual([third, third, '/p/k7qp4dxm/rules']);
    expect(html).toContain(`aria-label="${t('rounds.matchday', { number: 3 })}"`);
    expect(html).toContain(`>${t('rounds.matchday', { number: 3 })}<`);
  });

  it("names the days and the times by the person's own clock, in Spanish too", async () => {
    testLocale.current = 'es';
    testTimeZone.current = 'Asia/Kolkata';
    answerForOffice();
    const t = textsIn('es');

    const html = await open();

    expect(headingsIn(html).slice(2, 5)).toEqual([
      t('days.tomorrow'),
      'Viernes, 16 de junio',
      'Sábado, 17 de junio',
    ]);
    expect(cardsIn(html)).toEqual([
      '00:30 España – Portugal',
      '00:30 Croacia – Hungría',
      '00:30 Alemania – Bosnia y Herzegovina',
      '21:30 Dinamarca – Escocia',
    ]);
    const third = '/es/p/k7qp4dxm/picks?round=3';
    expect(linksIn(html)).toEqual([third, third, '/es/p/k7qp4dxm/rules']);
  });

  it('shows the round in the address, names the year when it is another one, and leads back', async () => {
    answerForOffice();
    const t = textsIn('en');

    const html = await open('3');

    expect(api.requirePool).toHaveBeenCalledWith('k7qp4dxm', '/picks?round=3');
    expect(api.roundOf).toHaveBeenCalledWith(office.id, officeNextRound.id);
    const third = t('rounds.matchday', { number: 3 });
    expect(titleIn(html)).toBe(tabTitle('en', t('nav.picks'), third, office.name));
    expect(headingsIn(html).slice(1, 3)).toEqual([third, 'Tuesday, January 2, 2029']);
    const [current, rules] = ['/p/k7qp4dxm/picks', '/p/k7qp4dxm/rules'];
    expect(linksIn(html)).toEqual([current, current, rules]);
  });

  it('names what is missing in the other rounds that lock next, beside the one on show', async () => {
    const t = textsIn('en');
    const at = { near: 'today', day: '', time: '19:00' };
    answerForOffice();

    const third = await open('3');

    const second = t('rounds.matchday', { number: 2 });
    expect(alertIn(third)).toEqual({
      says: [
        t('picks.missing', { count: 3 }),
        `${second} · ${t('matches.firstLock', { ...at, which: 'first' })}`,
        t('matches.toPicks'),
      ],
      leadsTo: '/p/k7qp4dxm/picks',
    });
    expect(watchIn(third)).toBe(`${asOf} ${tonight.locksAt}`);
  });

  it('names the one moment at which all rounds lock, and what is missing until then', async () => {
    const t = textsIn('en');
    const date = '2028-06-14T18:00:00.000Z';
    vi.useFakeTimers({ now: Date.parse(asOf), toFake: ['Date'] });
    answerForOffice({
      pool: { ...office, picksLock: { at: 'date', date } },
      rounds: roundsDueTogether,
      details: [officeRound, officeNextRound].map((round) => lockingAt(round, date)),
    });

    const html = await open();

    const at = { near: 'today', day: '', time: '18:00' };
    const line = `${t('locks.together', { ...at, count: 5 })} ${t('picks.how')}`;
    expect(html).toContain(asHtml(line));
    expect(cardsIn(html)).toHaveLength(4);
    expect(alertIn(html)).toEqual({
      says: [
        t('picks.missing', { count: 1 }),
        `${t('rounds.matchday', { number: 3 })} · ${t('matches.firstLock', { ...at, which: 'one' })}`,
        t('matches.toPicks'),
      ],
      leadsTo: '/p/k7qp4dxm/picks?round=3',
    });
    expect(watchIn(html)).toBe(`${asOf} ${date}`);
  });

  it('says when all picks have locked, once the one date of the pool is over', async () => {
    const t = textsIn('en');
    const date = '2028-06-14T15:00:00.000Z';
    vi.useFakeTimers({ now: Date.parse(asOf), toFake: ['Date'] });
    answerForOffice({
      pool: { ...office, picksLock: { at: 'date', date } },
      rounds: lockedRounds,
      details: [lockingAt(officeRound, date)],
    });

    const without = await open();
    const second = await open('2');

    for (const html of [without, second]) {
      expect(html).toContain(asHtml(t('picks.lockedTitle')));
      expect(html).toContain(asHtml(t('picks.lockedText', { moment: 'Jun 14, 15:00' })));
      expect(html).not.toContain(asHtml(t('picks.emptyTitle')));
      expect(html).not.toContain(asHtml(t('picks.how')));
      expect(cardsIn(html)).toEqual([]);
      expect(alertIn(html)).toBeUndefined();
    }
    expect(watchIn(without)).toBe(`${asOf} undefined`);
    expect(watchIn(second)).toBe(`${asOf} undefined`);
  });

  it('does not call the picks locked while a round that keeps the choice from before takes some', async () => {
    const t = textsIn('en');
    const date = '2028-06-14T15:00:00.000Z';
    vi.useFakeTimers({ now: Date.parse(asOf), toFake: ['Date'] });
    answerForOffice({
      pool: { ...office, picksLock: { at: 'date', date } },
      rounds: officeRounds.map((round) => (round.current ? round : { ...round, openMatches: 0 })),
      details: [officeRound, lockingAt(officeNextRound, date)],
    });

    const html = await open('3');

    expect(html).toContain(asHtml(t('picks.emptyTitle')));
    expect(html).not.toContain(asHtml(t('picks.lockedTitle')));
    expect(linksIn(html)).toContain('/p/k7qp4dxm/picks');
  });

  it('does not call the picks locked while the date of the pool lies ahead', async () => {
    const t = textsIn('en');
    const date = '2028-07-01T15:00:00.000Z';
    vi.useFakeTimers({ now: Date.parse(asOf), toFake: ['Date'] });
    answerForOffice({
      pool: { ...office, picksLock: { at: 'date', date } },
      rounds: lockedRounds,
    });

    const html = await open();

    expect(html).toContain(asHtml(t('picks.emptyTitle')));
    expect(html).not.toContain(asHtml(t('picks.lockedTitle')));
  });

  it('says so for a round that takes no picks, and leads on to the one that does', async () => {
    answerForOffice({ details: [{ ...officeFirstRound, matches: [] }, officeRound] });
    const t = textsIn('en');

    const html = await open('1');

    expect(headingsIn(html)).toEqual([
      t('nav.picks'),
      t('rounds.matchday', { number: 1 }),
      t('rules.title'),
    ]);
    expect(html).toContain(asHtml(t('picks.emptyTitle')));
    expect(html).not.toContain(asHtml(t('picks.how')));
    const [current, rules] = ['/p/k7qp4dxm/picks', '/p/k7qp4dxm/rules'];
    expect(linksIn(html)).toEqual([current, current, current, rules]);
  });

  it('says so while no round takes a pick, without asking for one', async () => {
    api.bracketPicksOf.mockResolvedValue(noBracket);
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

describe('the bracket on the page of the picks', () => {
  const locksAt = '2028-06-14T18:00:00.000Z';
  const today = { near: 'today', day: '', time: '18:00' };

  function bracketCardIn(html: string) {
    const link = html.indexOf('/picks/bracket');
    if (link < 0) {
      return undefined;
    }
    const card = html.slice(html.lastIndexOf('<h2', link), html.indexOf('/p>', link));
    const [section, ...says] = textsOf(card);
    return { section, says, leadsTo: linksIn(card)[0] };
  }

  it('is open too, says how much is chosen, and leads to the first step that misses something', async () => {
    const t = textsIn('en');
    answerForOffice({ bracket: { ...halfBracket, asOf, locksAt } });

    const html = await open();

    expect(api.bracketPicksOf).toHaveBeenCalledExactlyOnceWith(office.id);
    expect(bracketCardIn(html)).toEqual({
      section: t('bracket.alsoOpen'),
      says: [
        t('bracket.title'),
        t('bracket.count', { chosen: 33, count: 38 }),
        t('bracket.fillIn'),
        t('bracket.locks', today),
      ],
      leadsTo: '/p/k7qp4dxm/picks/bracket?round=2',
    });
    expect(watchIn(html)).toBe(`${asOf} ${locksAt}`);
  });

  it('starts at the groups, also while no match takes a pick, in Spanish too', async () => {
    testLocale.current = 'es';
    const t = textsIn('es');
    answerForOffice({ bracket: { ...emptyBracket, asOf, locksAt }, rounds: lockedRounds });

    const html = await open();

    expect(html).toContain(asHtml(t('picks.emptyTitle')));
    expect(bracketCardIn(html)).toMatchObject({
      section: t('bracket.alsoOpen'),
      says: expect.arrayContaining([t('bracket.count', { chosen: 0, count: 38 })]),
      leadsTo: '/es/p/k7qp4dxm/picks/bracket',
    });
    expect(watchIn(html)).toBe(`${asOf} ${locksAt}`);
  });

  it('can be changed once it is whole', async () => {
    const t = textsIn('en');
    answerForOffice({ bracket: { ...wholeBracket, asOf, locksAt } });

    const card = bracketCardIn(await open());

    expect(card?.says).toContain(t('bracket.count', { chosen: 38, count: 38 }));
    expect(card?.says).toContain(t('bracket.change'));
    expect(card?.leadsTo).toBe('/p/k7qp4dxm/picks/bracket');
  });

  it('names the champion once it has locked', async () => {
    const t = textsIn('en');
    const [locked, date] = [{ asOf, open: false }, '2028-06-09T16:00:00.000Z'];
    const line = t('bracket.locked', { near: 'other', day: 'Friday, June 9', time: '16:00' });
    answerForOffice({ bracket: { ...wholeBracket, ...locked, locksAt: date } });

    const html = await open();

    expect(bracketCardIn(html)).toEqual({
      section: t('bracket.yours'),
      says: [t('bracket.champion'), 'Spain', t('bracket.see'), line],
      leadsTo: '/p/k7qp4dxm/picks/bracket',
    });
    expect(watchIn(html)).toBe(`${asOf} ${tonight.locksAt}`);

    answerForOffice({ bracket: { ...bracketWith({}), ...locked, locksAt: date } });
    expect(bracketCardIn(await open())?.says).toContain(t('matches.noPick'));
  });

  it('is not there while the tournament has no whole tree', async () => {
    answerForOffice();

    expect(await open()).not.toContain('picks/bracket');
  });

  it('is not even asked for in a pool that does not play it', async () => {
    answerForOffice({ bracket: halfBracket, pool: { ...office, games: ['match_scores'] } });

    const html = await open();

    expect(html).not.toContain('picks/bracket');
    expect(api.bracketPicksOf).not.toHaveBeenCalled();
    expect(watchIn(html)).toBe(`${asOf} ${tonight.locksAt}`);
  });
});
