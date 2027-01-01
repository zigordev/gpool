import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { testLocale, testTimeZone } from '../../../../../../../test/locale.ts';
import { titleIn } from '../../../../../../../test/markup.tsx';
import {
  familyRound,
  familyRounds,
  knockoutRounds,
  lockingAt,
  officeFirstRound,
  officeNextRound,
  officeRound,
  officeRounds,
  officeSemiFinals,
  played,
  roundsDueTogether,
  started,
  tonight,
  waiting,
} from '../../../../../../../test/picks.ts';
import { family, noStandings, office, officeStandings } from '../../../../../../../test/pools.ts';
import { asHtml, tabTitle, textsIn } from '../../../../../../../test/texts.ts';
import { messagesOf } from '../../../../../../i18n/messages.ts';
import type { Pool, PoolRound, PoolRoundDetail, Standings } from '../../../../../../lib/pools.ts';
import { Providers } from '../../../providers.tsx';
import type { LockWatchProps } from '../lock-watch.client.tsx';
import Matches from './page.tsx';

const api = vi.hoisted(() => ({
  requirePool: vi.fn(),
  roundsOf: vi.fn(),
  roundOf: vi.fn(),
  standingsOf: vi.fn(),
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
  vi.clearAllMocks();
});

const { asOf } = officeRound;
const details = [officeFirstRound, officeRound, officeNextRound, familyRound];
const toLocks = 'href="/p/k7qp4dxm/manage/locks"';

interface Answers {
  readonly pool?: Pool;
  readonly rounds?: readonly PoolRound[];
  readonly matches?: PoolRoundDetail['matches'];
  readonly bracket?: PoolRoundDetail['bracket'];
  readonly locksAt?: string;
  readonly standings?: Standings;
}

async function open(round?: string, answers: Answers = {}): Promise<string> {
  const { pool = office, rounds = officeRounds, standings = officeStandings } = answers;
  const { matches, bracket = [], locksAt } = answers;
  api.requirePool.mockResolvedValue(pool);
  api.roundsOf.mockResolvedValue(rounds);
  api.standingsOf.mockResolvedValue(standings);
  api.roundOf.mockImplementation(async (_poolId: string, id: string) => {
    const asked = rounds.find((one) => one.id === id) as PoolRound;
    const planned = details.find((one) => one.id === id)?.matches ?? [];
    const detail: PoolRoundDetail = { ...asked, asOf, bracket, matches: matches ?? planned };
    return locksAt === undefined ? detail : lockingAt(detail, locksAt);
  });
  return render(
    await Matches({
      params: Promise.resolve({ pool: pool.shortId }),
      searchParams: Promise.resolve(round === undefined ? {} : { round }),
    })
  );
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

function headingsIn(html: string): string[] {
  return [...html.matchAll(/<h[1-6][^>]*>([^<]*)<\/h[1-6]>/g)].map(([, text]) => text ?? '');
}

function textsOf(html: string): string[] {
  return [...html.matchAll(/>([^<]+)</g)].map(([, text]) => (text ?? '').trim()).filter(Boolean);
}

function cardsIn(html: string): string[] {
  const [, ...cards] = html.split('<div class="ds-card">');
  return cards.map((card) => {
    const [inside = ''] = card.split('</section>');
    return textsOf(inside).join(' | ');
  });
}

function tilesIn(html: string): string[] {
  const tiles = html.matchAll(/<dt[^>]*>([^<]*)<\/dt><dd[^>]*>([^<]*)<\/dd>/g);
  return [...tiles].map(([, label, value]) => `${label}: ${value}`);
}

function arrowsIn(html: string): string[] {
  const arrows = html.matchAll(/<a rel="(\w+)"[^>]* aria-label="([^"]*)"[^>]* href="([^"]*)"/g);
  return [...arrows].map((arrow) => arrow.slice(1).join(' '));
}

function watchIn(html: string): string | undefined {
  return html.match(/<data value="([^"]*)"/)?.[1];
}

function alertIn(html: string) {
  const [, inside] = html.match(/<div class="ds-alert".*?>(.*?<\/a>)/) ?? [];
  return inside === undefined
    ? undefined
    : { says: textsOf(inside), leadsTo: inside.match(/href="([^"]*)"/)?.[1] };
}

describe('the page of the matches', () => {
  it('opens on the nearest round, day by day, with the ways to the rounds around it', async () => {
    const t = textsIn('en');

    const html = await open();

    expect(api.requirePool).toHaveBeenCalledWith('k7qp4dxm', '/matches');
    expect(new Set(api.roundOf.mock.calls.flat())).toEqual(new Set([office.id, officeRound.id]));
    expect(titleIn(html)).toBe(tabTitle('en', t('nav.matches'), office.name));
    expect(html).toContain('Office pool · European Championship 2028');
    expect(headingsIn(html)).toEqual([
      t('nav.matches'),
      t('rounds.matchday', { number: 2 }),
      t('days.today'),
      t('days.tomorrow'),
      'Saturday, June 17',
      'Sunday, June 18',
    ]);
    expect(html).toContain(`aria-label="${asHtml(t('matches.rounds'))}"`);
    expect(arrowsIn(html)).toEqual([
      `prev ${t('rounds.matchday', { number: 1 })} /p/k7qp4dxm/matches?round=1`,
      `next ${t('rounds.matchday', { number: 3 })} /p/k7qp4dxm/matches?round=3`,
    ]);
    expect(html).toContain(asHtml(t('locks.atKickOff')));
    expect(watchIn(html)).toBe(`${asOf} ${tonight.locksAt}`);
  });

  it('says of each match what a person can do with it, and leads to its own page', async () => {
    const t = textsIn('en');

    const html = await open();

    expect(cardsIn(html)).toEqual([
      `13:00 · ${t('matches.started')} | Italy – Albania | ${t('picks.locked')} | ${t('matches.yourPick', { home: 2, away: 0 })}`,
      `19:00 | Spain – Portugal | ${t('matches.yourPick', { home: 2, away: 1 })}`,
      `19:00 | Croatia – Hungary | ${t('matches.pick')}`,
      `19:00 | Germany – Bosnia and Herzegovina | ${t('matches.pick')}`,
      `16:00 | Denmark – Scotland | ${t('matches.pick')}`,
      `16:00 | Poland – ${t('match.open')}`,
    ]);
    for (const { id } of [started, tonight, waiting]) {
      expect(html).toContain(`href="/p/k7qp4dxm/matches/${id}"`);
    }
    const toPick = t('matches.pickMatch', { match: 'Croatia – Hungary' });
    expect(html).toMatch(new RegExp(`<a aria-label="${toPick}"[^>]* href="/p/k7qp4dxm/picks"`));
  });

  it('numbers a knockout match, and says where its teams come from until they are known', async () => {
    const t = textsIn('en');
    const places = { number: 41, homeOrigin: 'W37', awayOrigin: '3DEF' };
    const known = { ...tonight, ...places, number: 39 };
    const over = { ...played, ...places, number: 38 };

    const html = await open('2', { matches: [over, known, { ...waiting, ...places }] });

    expect(cardsIn(html)).toEqual([
      `16:00 · ${t('match.number', { number: 38 })} · ${t('matches.finished')} | Spain | 2–1 | Portugal | +10 | ${t('matches.yourPick', { home: 2, away: 1 })} · ${t('rules.exactScore')}`,
      `19:00 · ${t('match.number', { number: 39 })} | Spain – Portugal | ${t('matches.yourPick', { home: 2, away: 1 })}`,
      `16:00 · ${t('match.number', { number: 41 })} | Poland – 3rd in group D/E/F`,
    ]);
  });

  it('counts what a played round has brought, match by match and in all', async () => {
    const t = textsIn('en');

    const html = await open('1');

    expect(api.requirePool).toHaveBeenCalledWith('k7qp4dxm', '/matches?round=1');
    const first = t('rounds.matchday', { number: 1 });
    expect(titleIn(html)).toBe(tabTitle('en', t('nav.matches'), first, office.name));
    expect(cardsIn(html)).toEqual([
      `13:00 · ${t('matches.finished')} | Croatia | 0–0 | Hungary | +5 | ${t('matches.yourPick', { home: 1, away: 1 })} · ${t('rules.outcome')}`,
      `19:00 · ${t('matches.finished')} | Italy | 3–0 | Albania | 0 | ${t('matches.yourPick', { home: 0, away: 1 })}`,
      `16:00 · ${t('matches.finished')} | Hungary | 1–2 | Italy | 0 | ${t('matches.noPick')}`,
      `16:00 · ${t('matches.finished')} | Spain | 2–1 | Portugal | +10 | ${t('matches.yourPick', { home: 2, away: 1 })} · ${t('rules.exactScore')}`,
    ]);
    expect(html).toContain(`>${t('matches.gained', { points: 15 })}<`);
    expect(tilesIn(html)).toEqual([
      `${t('standings.thisRound')}: +15`,
      `${t('standings.place')}: ${t('matches.placeOf', { place: 2, count: 6 })}`,
      `${t('matches.missing')}: 3`,
    ]);
    expect(html).not.toContain(asHtml(t('locks.atKickOff')));
    expect(html).not.toContain(toLocks);
    expect(watchIn(html)).toBe(`${asOf} undefined`);
    expect(alertIn(html)).toBeUndefined();
    expect(headingsIn(html).slice(2)).toEqual([
      'Saturday, June 10',
      'Sunday, June 11',
      t('days.yesterday'),
    ]);
    expect(arrowsIn(html)).toEqual([
      `next ${t('rounds.matchday', { number: 2 })} /p/k7qp4dxm/matches`,
    ]);
  });

  it('counts what the bracket has brought in the round, and says it before the first day', async () => {
    const t = textsIn('en');
    const { matches, bracket } = officeSemiFinals;

    const html = await open('5', { rounds: knockoutRounds, matches, bracket });

    const [row = '', ...others] = html.split('<li class="ds-list__item">').slice(1);
    const reached = [
      t('bracket.rightMatches', { count: 1 }),
      t('bracket.rightRounds', { count: 1 }),
    ];
    expect(textsOf(`>${row.split('</li>')[0]}<`)).toEqual([
      t('bracket.title'),
      reached.join(' · '),
      '+12',
    ]);
    expect(row).toContain(`>${headingsIn(html)[2]}</h2>`);
    expect(others).toEqual([]);
    expect(tilesIn(html)[0]).toBe(`${t('standings.thisRound')}: +22`);
    expect(html).toContain(`>${t('matches.gained', { points: 22 })}<`);
  });

  it('counts the bracket also while no match of the round has a result', async () => {
    const t = textsIn('en');
    const matches = officeSemiFinals.matches.slice(1);

    const html = await open('5', {
      rounds: knockoutRounds,
      matches,
      bracket: officeSemiFinals.bracket,
    });

    expect(tilesIn(html)[0]).toBe(`${t('standings.thisRound')}: +12`);
    expect(html).toContain(`>${t('matches.gained', { points: 12 })}<`);
  });

  it('has no row for a bracket that has earned nothing in the round', async () => {
    const { matches } = officeSemiFinals;

    const html = await open('5', { rounds: knockoutRounds, matches });

    expect(html).not.toContain(`>${textsIn('en')('bracket.title')}<`);
  });

  it('leaves the points and the place open until a match has brought some', async () => {
    const t = textsIn('en');

    const html = await open(undefined, { standings: noStandings });

    expect(tilesIn(html)).toEqual([
      `${t('standings.thisRound')}: –`,
      `${t('standings.place')}: –`,
      `${t('matches.missing')}: 3`,
    ]);
    expect(html).not.toContain(t('matches.gained', { points: 0 }));
  });

  it("names the rule, the days and the times in Spanish and by the person's own clock", async () => {
    testLocale.current = 'es';
    testTimeZone.current = 'Asia/Kolkata';
    const t = textsIn('es');

    const html = await open(undefined, { pool: family, rounds: familyRounds });

    expect(headingsIn(html)).toEqual([
      t('nav.matches'),
      t('rounds.matchday', { number: 2 }),
      'Domingo, 11 de junio',
    ]);
    expect(cardsIn(html)).toEqual([
      `15:30 · ${t('matches.finished')} | Athletic Club | 3–1 | Real Unión | +3 | ${t('matches.yourPick', { home: 2, away: 0 })} · ${t('rules.goalDifference')}`,
    ]);
    expect(arrowsIn(html)).toEqual([
      `prev ${t('rounds.matchday', { number: 1 })} /es/p/m3t8wz2c/matches?round=1`,
    ]);
    expect(html).toContain(`href="/es/p/m3t8wz2c/matches/${familyRound.matches[0]?.id}"`);
  });

  it('says how a knockout match was decided', async () => {
    const t = textsIn('en');
    const level = { home: 1, away: 1 };
    const result = { afterNinetyMinutes: level, afterExtraTime: null, bestPlayerId: null };
    const shootOut = { ...played, result: { ...result, shootOut: { home: 3, away: 4 } } };
    const extraTime = {
      ...played,
      id: 'extra-time',
      result: { ...result, afterExtraTime: { home: 2, away: 1 }, shootOut: null },
    };

    const [penalties, longer] = cardsIn(await open('1', { matches: [shootOut, extraTime] }));

    const finished = `16:00 · ${t('matches.finished')}`;
    expect(penalties).toContain(
      `${finished} · ${t('match.onPenalties', { home: 3, away: 4 })} | Spain | 1–1 | Portugal`
    );
    expect(longer).toContain(`${finished} · ${t('match.afterExtraTime')} | Spain | 2–1 | Portugal`);
  });
});

describe('the lock of a round', () => {
  const t = textsIn('en');
  const soon = '2028-06-14T18:00:00.000Z';
  const tomorrow = '2028-06-15T12:00:00.000Z';
  const anHourAgo = '2028-06-14T15:00:00.000Z';

  it('is named when it comes before the matches start, and the page waits for it', async () => {
    const html = await open(undefined, { locksAt: soon });

    const words = { count: 5, near: 'today', day: '', time: '18:00' };
    expect(html).toContain(asHtml(t('locks.together', words)));
    expect(html).not.toContain(asHtml(t('locks.atKickOff')));
    expect(watchIn(html)).toBe(`${asOf} ${soon}`);
  });

  it('is a last moment while some matches start before it', async () => {
    const html = await open(undefined, { locksAt: tomorrow });

    const words = { near: 'tomorrow', day: '', time: '12:00' };
    expect(html).toContain(asHtml(t('locks.byThen', words)));
    expect(watchIn(html)).toBe(`${asOf} ${tonight.kickOff}`);
  });

  it('marks its matches as locked, and as started only from their kick-off on', async () => {
    const html = await open(undefined, { locksAt: anHourAgo });

    const locked = t('picks.locked');
    expect(cardsIn(html).slice(0, 3)).toEqual([
      `13:00 · ${t('matches.started')} | Italy – Albania | ${locked} | ${t('matches.yourPick', { home: 2, away: 0 })}`,
      `19:00 | Spain – Portugal | ${locked} | ${t('matches.yourPick', { home: 2, away: 1 })}`,
      `19:00 | Croatia – Hungary | ${locked} | ${t('matches.noPick')}`,
    ]);
    expect(cardsIn(html).at(-1)).toBe(
      `16:00 | Poland – ${t('match.open')} | ${locked} | ${t('matches.noPick')}`
    );
    expect(html).not.toContain(toLocks);
    expect(alertIn(html)).toBeUndefined();
    expect(watchIn(html)).toBe(`${asOf} ${tonight.kickOff}`);
  });

  it('leads only an admin to the page that changes it', async () => {
    const toAdmin = await open();
    const toMember = await open(undefined, { pool: { ...office, role: 'member' } });

    expect(toAdmin).toContain(`aria-label="${t('pool.editLocks')}"`);
    expect(toAdmin).toContain(toLocks);
    expect(toMember).toContain(asHtml(t('locks.atKickOff')));
    expect(toMember).not.toContain(toLocks);
  });
});

describe('the picks that are missing', () => {
  const t = textsIn('en');
  const today = { near: 'today', day: '', time: '19:00' };

  it('stand at the top with the first lock and the way to them', async () => {
    expect(alertIn(await open())).toEqual({
      says: [
        t('picks.missing', { count: 3 }),
        t('matches.firstLock', { ...today, which: 'first' }),
        t('matches.toPicks'),
      ],
      leadsTo: '/p/k7qp4dxm/picks',
    });
  });

  it('are the ones of the round in the address, with their day', async () => {
    const day = 'Tuesday, January 2, 2029';

    expect(alertIn(await open('3'))).toEqual({
      says: [
        t('picks.missing', { count: 1 }),
        t('matches.firstLock', { near: 'other', day, time: '19:00', which: 'one' }),
        t('matches.toPicks'),
      ],
      leadsTo: '/p/k7qp4dxm/picks?round=3',
    });
  });

  it('are named by their round while the page still shows the one before', async () => {
    const rounds = officeRounds.map((round, index) => ({ ...round, nearest: index === 0 }));

    const html = await open(undefined, { rounds });

    expect(headingsIn(html)[1]).toBe(t('rounds.matchday', { number: 1 }));
    const firstLock = t('matches.firstLock', { ...today, which: 'first' });
    expect(alertIn(html)).toEqual({
      says: [
        t('picks.missing', { count: 3 }),
        `${t('rounds.matchday', { number: 2 })} · ${firstLock}`,
        t('matches.toPicks'),
      ],
      leadsTo: '/p/k7qp4dxm/picks',
    });
    expect(watchIn(html)).toBe(`${asOf} ${tonight.locksAt}`);
  });

  it('are counted over every round that locks next, and lead to the first of them', async () => {
    const html = await open(undefined, {
      rounds: roundsDueTogether,
      locksAt: '2028-06-14T18:00:00.000Z',
    });

    const rounds = [2, 3].map((number) => t('rounds.matchday', { number })).join(' and ');
    const lock = t('matches.firstLock', { ...today, time: '18:00', which: 'all' });
    expect(alertIn(html)).toEqual({
      says: [t('picks.missing', { count: 4 }), `${rounds} · ${lock}`, t('matches.toPicks')],
      leadsTo: '/p/k7qp4dxm/picks',
    });
    expect(api.roundOf).toHaveBeenCalledWith(office.id, officeNextRound.id);
  });

  it('leave the moment to the line of the round when all of it locks together', async () => {
    const html = await open(undefined, { locksAt: '2028-06-14T18:00:00.000Z' });

    const line = t('locks.together', { ...today, time: '18:00', count: 5 });
    expect(html.split(asHtml(line))).toHaveLength(2);
    expect(alertIn(html)).toEqual({
      says: [t('picks.missing', { count: 3 }), t('matches.toPicks')],
      leadsTo: '/p/k7qp4dxm/picks',
    });
  });

  it('are not brought up on a round that somebody opened to look at', async () => {
    const rounds = officeRounds.map((round, index) => ({ ...round, nearest: index === 0 }));

    expect(alertIn(await open('1', { rounds }))).toBeUndefined();
  });

  it('start with the first match that still takes one', async () => {
    const matches = [{ ...started, pick: null }, tonight, ...officeRound.matches.slice(4)];

    const says = alertIn(await open(undefined, { matches }))?.says;

    const lock = { which: 'one', near: 'other', day: 'Saturday, June 17', time: '16:00' };
    expect(says).toContain(t('picks.missing', { count: 1 }));
    expect(says).toContain(t('matches.firstLock', lock));
  });

  it('are none once every pick of the round is made, or a match has locked since', async () => {
    const rounds = officeRounds.map((round) => ({ ...round, missingPicks: 0 }));
    const complete = officeRound.matches.map((match) => ({ ...match, pick: tonight.pick }));
    const lockedSince = [{ ...started, pick: null }, tonight];

    expect(alertIn(await open(undefined, { rounds, matches: complete }))).toBeUndefined();
    expect(alertIn(await open(undefined, { matches: lockedSince }))).toBeUndefined();
  });
});

describe('a competition of one round', () => {
  it('has no way to another one', async () => {
    const html = await open(undefined, { rounds: officeRounds.slice(1, 2) });

    expect(cardsIn(html)).toHaveLength(6);
    expect(arrowsIn(html)).toEqual([]);
  });
});

describe('a round without a match to show', () => {
  it('says so in a competition that has none yet, without asking for one', async () => {
    const t = textsIn('en');
    const rounds = officeRounds.map((round) => ({ ...round, nearest: false, knownMatches: 0 }));

    const html = await open(undefined, { rounds });

    expect(headingsIn(html)).toEqual([t('nav.matches')]);
    expect(html).toContain(asHtml(t('matches.emptyTitle')));
    expect(html).toContain(asHtml(t('matches.emptyText')));
    expect(html).not.toContain('<nav');
    expect(api.roundOf).not.toHaveBeenCalled();
    expect(api.standingsOf).not.toHaveBeenCalled();
  });

  it('says so for one in the address, and leads back to the others', async () => {
    const t = textsIn('en');

    const html = await open('4');

    expect(html).toContain(asHtml(t('matches.emptyTitle')));
    expect(arrowsIn(html)).toEqual([
      `prev ${t('rounds.matchday', { number: 3 })} /p/k7qp4dxm/matches?round=3`,
      `next ${t('rounds.semiFinals')} /p/k7qp4dxm/matches?round=5`,
    ]);
  });
});
