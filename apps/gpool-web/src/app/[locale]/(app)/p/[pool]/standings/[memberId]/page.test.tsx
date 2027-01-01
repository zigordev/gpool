import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { testLocale, testTimeZone } from '../../../../../../../../test/locale.ts';
import { titleIn } from '../../../../../../../../test/markup.tsx';
import {
  bensFirstRound,
  bensRound,
  familyRounds,
  knockoutRounds,
  lockingAt,
  officeEmptyRound,
  officeFinal,
  officeFirstRound,
  officeRound,
  officeRounds,
  officeSemiFinals,
  officeThirdPlace,
  tonight,
} from '../../../../../../../../test/picks.ts';
import {
  classic,
  firstMembers,
  fourThreeTwo,
  knockoutStandings,
  noStandings,
  office,
  officeStandings,
} from '../../../../../../../../test/pools.ts';
import { asHtml, tabTitle, textsIn } from '../../../../../../../../test/texts.ts';
import { messagesOf } from '../../../../../../../i18n/messages.ts';
import type {
  Pool,
  PoolMember,
  PoolRound,
  PoolRoundDetail,
  Rules,
  Standings,
} from '../../../../../../../lib/pools.ts';
import { Providers } from '../../../../providers.tsx';
import type { LockWatchProps } from '../../lock-watch.client.tsx';
import MemberStanding from './page.tsx';

const api = vi.hoisted(() => ({
  requirePool: vi.fn(),
  memberOf: vi.fn(),
  standingsOf: vi.fn(),
  rulesOf: vi.fn(),
  roundsOf: vi.fn(),
  roundOf: vi.fn(),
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
const [ada, ben] = firstMembers as [PoolMember, PoolMember];
const bensPage = `/p/k7qp4dxm/standings/${ben.id}`;

interface Answers {
  readonly pool?: Pool;
  readonly rules?: Rules;
  readonly rounds?: readonly PoolRound[];
  readonly shown?: readonly PoolRoundDetail[];
  readonly standings?: Standings;
}

async function open(
  member: PoolMember | undefined,
  round?: string,
  {
    pool = office,
    rules = classic,
    rounds = officeRounds,
    shown = [bensFirstRound, bensRound],
    standings = officeStandings,
  }: Answers = {}
): Promise<string> {
  api.requirePool.mockResolvedValue(pool);
  api.memberOf.mockResolvedValue(member);
  api.standingsOf.mockResolvedValue(standings);
  api.rulesOf.mockResolvedValue(rules);
  api.roundsOf.mockResolvedValue(rounds);
  api.roundOf.mockImplementation(async (_poolId: string, roundId: string) =>
    shown.find(({ id }) => id === roundId)
  );
  return render(
    await MemberStanding({
      params: Promise.resolve({ pool: pool.shortId, memberId: member?.id ?? 'a/b' }),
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

function textsOf(html: string): string[] {
  return [...html.matchAll(/>([^<]+)</g)].map(([, text]) => (text ?? '').trim()).filter(Boolean);
}

function headIn(html: string): string[] {
  const [, name = '', about = ''] =
    html.match(/<h1[^>]*>(.*?)<\/h1>.*?<p class="ds-page-header__description">(.*?)<\/p>/) ?? [];
  return [name, about].map((part) => textsOf(`>${part}<`).join(' '));
}

function headerIn(html: string): string {
  return html.match(/<header.*?<\/header>/)?.[0] ?? '';
}

function tilesIn(html: string): string[] {
  const tiles = html.matchAll(/<dt[^>]*>([^<]*)<\/dt><dd[^>]*>([^<]*)<\/dd>/g);
  return [...tiles].map(([, label, value]) => `${label}: ${value}`);
}

function arrowsIn(html: string): string[] {
  const arrows = html.matchAll(/<a rel="(\w+)"[^>]* aria-label="([^"]*)"[^>]* href="([^"]*)"/g);
  return [...arrows].map((arrow) => arrow.slice(1).join(' '));
}

function rowsIn(html: string): string[] {
  const [, ...rows] = html.split('<li class="ds-list__item">');
  return rows.map((row) => textsOf(row.split('</li>')[0] ?? '').join(' | '));
}

function countsIn(html: string): string | undefined {
  return html.match(/<\/dl><p class="[^"]*">([^<]*)<\/p>/)?.[1]?.replaceAll('\u00A0', ' ');
}

function locksIn(html: string): number {
  return html.split('lucide-lock').length - 1;
}

describe('the page of one person in a pool', () => {
  it('shows who it is, their place and what they have earned, with the way back', async () => {
    const html = await open(ben);

    expect(api.requirePool).toHaveBeenCalledWith('k7qp4dxm', `/standings/${ben.id}`);
    expect(api.memberOf).toHaveBeenCalledWith(office.id, ben.id);
    expect(titleIn(html)).toBe(tabTitle('en', ben.name, t('nav.standings'), office.name));
    expect(headIn(html)).toEqual([
      'Ben Carter',
      `${t('standings.summary', { place: 3, count: 6, points: 30 })} · ${t('members.joined', { when: 'Dec 28, 2026' })}`,
    ]);
    expect(html).toMatch(/<a class="ds-breadcrumbs__link" href="\/p\/k7qp4dxm\/standings"/);
    expect(html).toContain('aria-current="page">Ben Carter<');
    expect(tilesIn(html)).toEqual([`${t('rules.matchScores')}: 30`, `${t('bracket.title')}: 0`]);
    expect(countsIn(html)).toBe(`${t('rules.exactScores')}: 1 · ${t('rules.outcomes')}: 4`);
    expect(headerIn(html)).not.toContain(t('pools.admin'));
  });

  it('opens on the nearest round, where a pick shows only once its match has started', async () => {
    const html = await open(ben);

    expect(api.roundOf).toHaveBeenCalledExactlyOnceWith(office.id, officeRound.id, ben.id);
    expect(html).toContain(`>${t('rounds.matchday', { number: 2 })}</h2>`);
    expect(arrowsIn(html)).toEqual([
      `prev ${t('rounds.matchday', { number: 1 })} ${bensPage}?round=1`,
      `next ${t('rounds.matchday', { number: 3 })} ${bensPage}?round=3`,
    ]);
    const at = { near: 'other', day: '' };
    expect(rowsIn(html)).toEqual([
      `Italy – Albania | ${t('matches.picked', { home: 1, away: 0 })} · ${t('matches.started')} | ${t('picks.locked')}`,
      `Spain – Portugal | ${t('standings.hidden', { ...at, near: 'today', time: '19:00' })}`,
      `Croatia – Hungary | ${t('standings.hidden', { ...at, near: 'today', time: '19:00' })}`,
      `Germany – Bosnia and Herzegovina | ${t('standings.hidden', { ...at, near: 'tomorrow', time: '19:00' })}`,
      `Denmark – Scotland | ${t('standings.hidden', { ...at, day: 'Saturday, June 17', time: '16:00' })}`,
      `Poland – ${t('match.open')} | Sunday, June 18, 16:00`,
    ]);
    expect(locksIn(html)).toBe(4);
    expect(html).toContain(asHtml(t('standings.hiddenNote')));
    expect(html).not.toContain(t('matches.gained', { points: 0 }));
    expect(html).toContain(`<data value="${officeRound.asOf} ${tonight.locksAt}"`);
    expect(html).toContain(`href="/p/k7qp4dxm/matches/${tonight.id}"`);
  });

  it('counts what a played round has brought them, match by match and in all', async () => {
    const html = await open(ben, '1');

    expect(api.requirePool).toHaveBeenCalledWith('k7qp4dxm', `/standings/${ben.id}?round=1`);
    expect(api.roundOf).toHaveBeenCalledExactlyOnceWith(office.id, officeFirstRound.id, ben.id);
    const first = t('rounds.matchday', { number: 1 });
    expect(titleIn(html)).toBe(tabTitle('en', ben.name, first, t('nav.standings'), office.name));
    expect(html).toContain(`>${t('matches.gained', { points: 10 })}<`);
    expect(rowsIn(html)).toEqual([
      `Croatia | 0–0 | Hungary | ${t('matches.picked', { home: 2, away: 1 })} | 0`,
      `Italy | 3–0 | Albania | ${t('matches.picked', { home: 1, away: 0 })} · ${t('rules.outcome')} | +5`,
      `Hungary | 1–2 | Italy | ${t('matches.noPick')} | 0`,
      `Spain | 2–1 | Portugal | ${t('matches.picked', { home: 1, away: 0 })} · ${t('rules.outcome')} | +5`,
    ]);
    expect(locksIn(html)).toBe(0);
    expect(html).not.toContain(asHtml(t('standings.hiddenNote')));
    expect(arrowsIn(html)).toEqual([`next ${t('rounds.matchday', { number: 2 })} ${bensPage}`]);
  });

  it('shows you all of your own picks, also those that nobody else sees yet', async () => {
    const html = await open(ada, undefined, { shown: [officeRound] });

    expect(headIn(html)[0]).toBe(t('members.you', { name: 'Ada Lovelace' }));
    expect(rowsIn(html)).toEqual([
      `Italy – Albania | ${t('matches.yourPick', { home: 2, away: 0 })} · ${t('matches.started')} | ${t('picks.locked')}`,
      `Spain – Portugal | ${t('matches.yourPick', { home: 2, away: 1 })} · ${t('days.today')}, 19:00`,
      `Croatia – Hungary | ${t('matches.noPick')} · ${t('days.today')}, 19:00`,
      `Germany – Bosnia and Herzegovina | ${t('matches.noPick')} · ${t('days.tomorrow')}, 19:00`,
      `Denmark – Scotland | ${t('matches.noPick')} · Saturday, June 17, 16:00`,
      `Poland – ${t('match.open')} | Sunday, June 18, 16:00`,
    ]);
    expect(locksIn(html)).toBe(0);
    expect(html).not.toContain(asHtml(t('standings.hiddenNote')));
    expect(html).toContain(`<data value="${officeRound.asOf} ${tonight.locksAt}"`);
  });

  it('hides a pick until it locks, and shows it from then on, also before the match starts', async () => {
    const today = `${t('days.today')}, 19:00`;
    const soon = '2028-06-14T18:00:00.000Z';
    const anHourAgo = '2028-06-14T15:00:00.000Z';
    const seen = bensRound.matches.map((match) => ({ ...match, pick: { home: 1, away: 0 } }));
    const ofBen = { ...bensRound, matches: seen };

    const before = await open(ben, undefined, { shown: [lockingAt(bensRound, soon)] });
    const after = await open(ben, undefined, {
      shown: [lockingAt(ofBen as PoolRoundDetail, anHourAgo)],
    });

    const lock = { near: 'today', day: '', time: '18:00' };
    expect(rowsIn(before)[1]).toBe(`Spain – Portugal | ${t('standings.hidden', lock)}`);
    expect(before).toContain(`<data value="${officeRound.asOf} ${soon}"`);
    expect(rowsIn(after)[1]).toBe(
      `Spain – Portugal | ${t('matches.picked', { home: 1, away: 0 })} · ${today} | ${t('picks.locked')}`
    );
    expect(after).not.toContain(asHtml(t('standings.hiddenNote')));
    expect(after).toContain(`<data value="${officeRound.asOf} ${tonight.kickOff}"`);
  });

  it('says who is an admin, and leads only an admin to the role of a person', async () => {
    const manage = `aria-label="${t('standings.manage', { name: 'Ben Carter' })}"`;

    const toAdmin = await open(ben);
    const toMember = await open(ada, undefined, { pool: { ...office, role: 'member' } });

    expect(toAdmin).toMatch(
      new RegExp(`<a ${manage}[^>]* href="/p/k7qp4dxm/members/${ben.id}">${t('nav.manage')}</a>`)
    );
    expect(headerIn(toMember)).toContain(`>${t('pools.admin')}<`);
    expect(toMember).not.toContain('/p/k7qp4dxm/members/');
  });

  it('counts by the rules of the pool', async () => {
    const html = await open(ben, undefined, { rules: fourThreeTwo });

    expect(tilesIn(html)).toEqual([
      `${t('rules.exactScores')}: 1`,
      `${t('rules.goalDifferences')}: 0`,
      `${t('rules.outcomes')}: 4`,
    ]);
    expect(countsIn(html)).toBeUndefined();
  });

  it('says what each game gave, and what the bracket brought in a round, before its matches', async () => {
    const html = await open(ada, undefined, {
      rounds: knockoutRounds,
      shown: [officeSemiFinals],
      standings: knockoutStandings,
    });

    expect(tilesIn(html)).toEqual([`${t('rules.matchScores')}: 65`, `${t('bracket.title')}: 34`]);
    expect(html).toContain(`>${t('matches.gained', { points: 22 })}<`);
    const reached = [
      t('bracket.rightMatches', { count: 1 }),
      t('bracket.rightRounds', { count: 1 }),
    ];
    expect(rowsIn(html)).toEqual([
      `${t('bracket.title')} | ${reached.join(' · ')} | +12`,
      `Spain | 2–1 | Netherlands | ${t('matches.yourPick', { home: 2, away: 1 })} · ${t('rules.exactScore')} | +10`,
      `France – Italy | ${t('matches.noPick')} · ${t('days.today')}, 19:00`,
    ]);
  });

  it.each([
    [
      'the finalists and the champion',
      '7',
      officeFinal,
      'In the final: Spain and France · Champion: Spain | +35',
    ],
    ['the winner of the match for third place', '6', officeThirdPlace, 'Third place: Italy | +5'],
  ])('names %s of a bracket', async (_, round, shown, words) => {
    const html = await open(ada, round, { rounds: knockoutRounds, shown: [shown] });

    expect(rowsIn(html)[0]).toBe(`${t('bracket.title')} | ${words}`);
  });

  it('counts the teams that a bracket had right, in Spanish too', async () => {
    testLocale.current = 'es';
    const spanish = textsIn('es');
    const [line] = officeSemiFinals.bracket;
    const bracket = [line, line, line].map((one) => ({ ...one, points: 8 }));
    const shown = { ...officeSemiFinals, bracket } as PoolRoundDetail;

    const html = await open(ada, undefined, { rounds: knockoutRounds, shown: [shown] });

    expect(rowsIn(html)[0]).toBe(
      `${spanish('bracket.title')} | ${spanish('bracket.rightMatches', { count: 3 })} | +24`
    );
  });

  it('has nothing to count before the first result', async () => {
    const html = await open(ada, undefined, { standings: noStandings, shown: [officeRound] });

    expect(headIn(html)[1]).toMatch(new RegExp(`^${t('standings.emptyTitle')} · `));
    expect(tilesIn(html)).toEqual([]);
    expect(rowsIn(html)).toHaveLength(6);
  });

  it('says so when Gpool knows no match yet, in the round or in the whole season', async () => {
    const rounds = familyRounds.map((round) => ({ ...round, nearest: false, knownMatches: 0 }));

    const ofRound = await open(ben, '4', { shown: [officeEmptyRound] });
    const ofSeason = await open(ben, undefined, { rounds });

    for (const html of [ofRound, ofSeason]) {
      expect(html).toContain(asHtml(t('matches.emptyTitle')));
      expect(rowsIn(html)).toEqual([]);
    }
    expect(ofRound).toContain(`>${t('rounds.quarterFinals')}</h2>`);
    expect(arrowsIn(ofRound)[0]).toContain(`${bensPage}?round=3`);
    expect(api.roundOf).toHaveBeenCalledTimes(1);
  });

  it('speaks Spanish, by the clock of the person who looks', async () => {
    testLocale.current = 'es';
    testTimeZone.current = 'Asia/Kolkata';
    const spanish = textsIn('es');
    const at = { near: 'other', day: '' };

    const html = await open(ben);

    expect(headIn(html)[1]).toContain(
      spanish('standings.summary', { place: 3, count: 6, points: 30 })
    );
    expect(rowsIn(html).slice(0, 2)).toEqual([
      `Italia – Albania | ${spanish('matches.picked', { home: 1, away: 0 })} · ${spanish('matches.started')} | ${spanish('picks.locked')}`,
      `España – Portugal | ${spanish('standings.hidden', { ...at, near: 'tomorrow', time: '00:30' })}`,
    ]);
  });

  it.each([
    ['nobody in the pool has that id', undefined, officeStandings],
    ['the person has just left', ben, noStandings],
  ])('leads back to the standings when %s', async (_, member, standings) => {
    await expect(open(member, undefined, { standings })).rejects.toMatchObject({
      digest: expect.stringContaining(';/p/k7qp4dxm/standings;'),
    });
    expect(api.requirePool).toHaveBeenCalledWith('k7qp4dxm', `/standings/${member?.id ?? 'a%2Fb'}`);
    expect(api.roundOf).not.toHaveBeenCalled();
  });
});
