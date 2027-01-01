import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { testLocale } from '../../../../../test/locale.ts';
import { titleIn } from '../../../../../test/markup.tsx';
import { officeRounds } from '../../../../../test/picks.ts';
import {
  askers,
  bracketPoints,
  classic,
  family,
  firstMembers,
  fourThreeTwo,
  knockoutStandings,
  noStandings,
  office,
  officeChanged,
  officeMade,
  officeStandings,
  openSeasons,
  ruleSets,
  simple,
  toFamily,
  toOffice,
} from '../../../../../test/pools.ts';
import { asHtml, rulesInShort, tabTitle, textsIn } from '../../../../../test/texts.ts';
import { messagesOf } from '../../../../i18n/messages.ts';
import type {
  Invitation,
  Pool,
  PoolChange,
  PoolMember,
  PoolRound,
  Rules,
  Standing,
  Standings,
} from '../../../../lib/pools.ts';
import { Providers } from '../providers.tsx';

const auth = vi.hoisted(() => ({
  requireUser: vi.fn(async (_returnTo: string) => ({
    name: 'Ada Lovelace',
    email: 'ada@example.com',
  })),
  signedInUser: vi.fn(async (): Promise<unknown> => null),
}));
const log = vi.hoisted(() => ({ warn: vi.fn() }));

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ cookie: 'gpool.session_token=abc' }),
}));
vi.mock('../../../../lib/auth.ts', () => auth);
vi.mock('../../../../lib/logger.ts', () => ({ getLogger: () => log }));
vi.mock('../../../../lib/config.ts', () => ({
  getConfig: () => ({
    API_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    APP_URL: 'https://gpool.example.com',
  }),
}));

const poolsPath = '/api/v1/pools';
const seasonsPath = '/api/v1/open-seasons';
const setsPath = '/api/v1/rule-sets';
const rulesPath = `/api/v1/pools/${office.id}/rules`;
const standingsPath = `/api/v1/pools/${office.id}/standings`;
const roundsPath = `/api/v1/pools/${office.id}/rounds`;
const membersPath = `/api/v1/pools/${office.id}/members`;
const changesPath = `/api/v1/pools/${office.id}/changes`;
const requestsPath = `/api/v1/pools/${office.id}/requests`;
const settingsPage = '/p/k7qp4dxm/manage/settings';
const scoringPage = '/p/k7qp4dxm/manage/scoring';
const locksPage = '/p/k7qp4dxm/manage/locks';
const onDate = { at: 'date', date: '2026-06-14T18:00:00.000Z' } as const;
const lessForTheWinner = { ...classic, matchScores: { ...classic.matchScores, outcome: 4 } };
const onlyScores: Rules = { matchScores: classic.matchScores };
const withoutBracket: Pool = { ...office, games: ['match_scores'] };
const invitationPath = '/api/v1/invitations';
const [ada, ben] = firstMembers as [PoolMember, PoolMember];

let server: Server;
let answers: Map<string, unknown>;
let asked: (string | undefined)[];
const t = textsIn('en');

beforeEach(async () => {
  vi.useFakeTimers({ now: Date.parse('2026-12-30T08:00:00.000Z'), toFake: ['Date'] });
  auth.signedInUser.mockResolvedValue({ name: 'Ada Lovelace' });
  asked = [];
  answers = new Map<string, unknown>([
    [poolsPath, { items: [office, family] }],
    [seasonsPath, { items: openSeasons }],
    [setsPath, { items: ruleSets }],
    [rulesPath, classic],
    [standingsPath, officeStandings],
    [roundsPath, { items: officeRounds }],
    [membersPath, { items: firstMembers }],
    [changesPath, { items: [officeMade] }],
    [requestsPath, { items: askers }],
    [invitationPath, { items: [toOffice] }],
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
      <Providers>{page}</Providers>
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
    expect(linksIn(html)).toEqual([
      '/pools/join',
      '/pools/new',
      '/p/k7qp4dxm/matches',
      '/p/m3t8wz2c/matches',
    ]);
    expect(textOf(html)).toContain('Office pool European Championship 2028 · 8 members Admin');
    expect(textOf(html)).toContain('La familia del domingo First Division 2028-29 · One member');
    expect(html.match(/ds-pill/g)).toHaveLength(1);
  });

  it('lead someone without one to joining or making the first, in Spanish too', async () => {
    testLocale.current = 'es';
    answers.set(poolsPath, { items: [] });
    const spanish = textsIn('es');

    const html = await list();

    expect(html).toContain(asHtml(spanish('pools.emptyTitle')));
    expect(html).toContain(asHtml(spanish('pools.emptyText')));
    expect(linksIn(html)).toEqual(['/es/pools/join', '/es/pools/new']);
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

  it('offers every open competition and every set of rules, with the first of each chosen', async () => {
    const html = await form();

    expect(auth.requireUser).toHaveBeenCalledWith('/pools/new');
    expect(asked.sort()).toEqual(['/api/v1/open-seasons?limit=100', setsPath]);
    expect(linksIn(html)).toEqual(['/pools']);
    expect(html.match(/type="radio"/g)).toHaveLength(5);
    const [season, set, ...others] = html.match(/<input[^>]* checked=""[^>]*>/g) ?? [];
    expect(season).toContain(`value="${openSeasons[0]?.id}"`);
    expect(set).toContain('value="classic"');
    expect(others).toEqual([]);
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

  it('shows an admin who is in it, who asks to join, and what happened last', async () => {
    const html = await show();

    expect(auth.requireUser).toHaveBeenCalledWith('/p/k7qp4dxm');
    expect(asked).toContain(`${membersPath}?limit=6`);
    expect(asked).toContain(`${changesPath}?limit=3`);
    expect(textOf(html)).toContain('Pool Office pool · European Championship 2028');
    expect(textOf(html)).toContain(
      [
        t('nav.manage'),
        `${t('nav.settings')} ${t('pool.settings')}`,
        `${t('nav.members')} 8 members · 2 people ask to join`,
        `${t('scoring.title')} ${t('pool.scoring')}`,
        `${t('locks.title')} ${t('locks.kickOff')}`,
        t('pool.manageNote'),
      ].join(' ')
    );
    expect(html).toMatch(/<h2><a class="[^"]+" href="\/p\/k7qp4dxm\/members">8 members<svg /);
    expect(html).toContain(
      'aria-label="Ada Lovelace, Ben Carter, Cleo Duarte, Dani Etxeberria, Eva Sanz, and Fay Oduya"'
    );
    expect(textOf(html)).toContain(t('pool.others', { count: 2 }));
    expect(textOf(html)).toContain('Ada Lovelace made the pool.');
    const members = '/p/k7qp4dxm/members';
    const [rules, history] = ['/p/k7qp4dxm/rules', '/p/k7qp4dxm/history'];
    expect(linksIn(html)).toEqual([
      ...[settingsPage, members, scoringPage, locksPage],
      ...[settingsPage, scoringPage, rules, members, history],
    ]);
  });

  it('names the way that picks lock where an admin changes it', async () => {
    const lockOf = async (picksLock: Pool['picksLock']) => {
      answers.set(poolsPath, { items: [{ ...office, picksLock }] });
      return textOf(await show());
    };

    const row = t('locks.title');
    expect(await lockOf({ at: 'round_start' })).toContain(`${row} ${t('locks.roundStart')}`);
    const moment = t('locks.on', { moment: 'Jun 14, 18:00' });
    expect(await lockOf(onDate)).toContain(`${row} ${moment}`);
  });

  it('lets every member invite, and shows only the admins what there is to manage', async () => {
    const member = { ...office, role: 'member', requestCount: null };
    answers.set(poolsPath, { items: [member] });

    const html = await show();

    expect(html).toContain(asHtml(t('pool.invite')));
    expect(html).not.toContain(asHtml(t('nav.manage')));
    expect(linksIn(html)).toEqual([
      '/p/k7qp4dxm/rules',
      '/p/k7qp4dxm/members',
      '/p/k7qp4dxm/history',
    ]);
  });

  it('shows the pinned note as it was written, with who pinned it and when', async () => {
    const note = office.note as NonNullable<Pool['note']>;
    const when = 'Dec 28, 21:00';
    const byAda = t('pool.pinnedBy', { name: 'Ada Lovelace', when });

    const html = await show();
    expect(html).toContain(`>${note.text}</p>`);
    expect(textOf(html)).toContain(`${byAda} ${t('pool.edit')} Spain – Italy tonight at 21:00.`);
    expect(html).toContain(`aria-label="${t('pool.editNote')}"`);

    answers.set(poolsPath, { items: [{ ...office, note: { ...note, by: null } }] });
    expect(textOf(await show())).toContain(`${t('pool.pinned', { when })} ${t('pool.edit')} Spain`);

    answers.set(poolsPath, { items: [{ ...office, note: null }] });
    expect(await show()).not.toContain(asHtml(t('pool.editNote')));
  });

  it('says in one line what a pick earns, and whether the bracket scores too', async () => {
    const two = rulesInShort('en', { exactScoreInShort: 10, outcomeInShort: 5 });
    const links = `${t('pool.edit')} ${t('rules.all')}`;
    expect(textOf(await show())).toContain(
      `${t('rules.title')} ${links} ${two} ${t('rules.bracketToo')}`
    );

    answers.set(rulesPath, fourThreeTwo);
    const three = { exactScoreInShort: 4, goalDifferenceInShort: 3, outcomeInShort: 2 };
    const text = textOf(await show());
    expect(text).toContain(rulesInShort('en', three));
    expect(text).not.toContain(t('rules.bracketToo'));
  });

  it('counts nobody twice while it shows them all, and says nothing of requests without one', async () => {
    answers.set(poolsPath, { items: [{ ...office, memberCount: 1, requestCount: 0 }] });
    answers.set(membersPath, { items: firstMembers.slice(0, 1) });

    const html = await show();

    expect(html).toMatch(/<h2><a [^>]+>One member<svg /);
    expect(html).toContain('<span class="ds-list-row__detail">One member</span>');
    expect(html).toContain('aria-label="Ada Lovelace"');
    expect(textOf(html)).not.toMatch(/and \d+ more/);
  });
});

describe('the rules of a pool', () => {
  async function show(): Promise<string> {
    const { default: Rules } = await import('../p/[pool]/rules/page.tsx');
    return render(await Rules(params));
  }

  function linesIn(html: string): string[] {
    const rows = html.matchAll(/<li class="ds-list__item">(.*?)<\/li>/g);
    return [...rows].map(([, line]) => textOf(line ?? ''));
  }

  function lineOf(rule: 'exactScore' | 'goalDifference' | 'outcome', points: number): string {
    const inWords = textsIn(testLocale.current);
    const parts = [inWords(`rules.${rule}`), inWords(`rules.${rule}Example`)];
    return asHtml([...parts, inWords('rules.points', { points })].join(' '));
  }

  function inBracket(place: string, detail: string, points: number): string {
    return asHtml([place, detail, t('rules.points', { points })].join(' '));
  }

  const final = t('rounds.final');
  const lastLines = [
    inBracket(final, t('rules.eachFinalist'), 10),
    inBracket(t('bracket.champion'), t('rules.onTop'), 15),
    inBracket(t('rounds.thirdPlace'), t('rules.thirdWinner'), 5),
  ];

  beforeEach(() => {
    answers.set(changesPath, { items: [] });
  });

  it('show what each line gives, with an example, and leave out what gives nothing', async () => {
    answers.set(poolsPath, { items: [{ ...office, role: 'member', requestCount: null }] });

    const html = await show();

    expect(auth.requireUser).toHaveBeenCalledWith('/p/k7qp4dxm/rules');
    expect(linksIn(html)).toEqual(['/p/k7qp4dxm']);
    expect(linesIn(html).slice(0, 2)).toEqual([lineOf('exactScore', 10), lineOf('outcome', 5)]);
    expect(html).toContain(asHtml(t('rules.bestLine')));
  });

  it('show what the bracket gives in each round that the season plays', async () => {
    const html = await show();

    expect(html).toContain(`>${t('bracket.title')}</h2>`);
    expect(html).toContain(asHtml(t('rules.bracketText')));
    expect(linesIn(html).slice(2)).toEqual([
      inBracket(t('rounds.quarterFinals'), t('rules.matchThenRound', { points: 3 }), 6),
      inBracket(t('rounds.semiFinals'), t('rules.matchThenRound', { points: 4 }), 8),
      ...lastLines,
    ]);
  });

  it('say in words what a round of the bracket asks for, and leave out what gives nothing', async () => {
    const [table, last] = [officeRounds.slice(0, 3), officeRounds.slice(3)] as [
      PoolRound[],
      [PoolRound, ...PoolRound[]],
    ];
    const sooner = (['round_of_32', 'round_of_16'] as const).map((kind) => ({ ...last[0], kind }));
    answers.set(roundsPath, { items: [...table, ...sooner, ...last] });
    const bracket = {
      ...bracketPoints,
      roundOf32: { exactMatch: 0, rightRound: 0 },
      roundOf16: { exactMatch: 0, rightRound: 2 },
      quarterFinals: { exactMatch: 6, rightRound: 0 },
      semiFinals: { exactMatch: 8, rightRound: 8 },
      champion: 0,
    };
    answers.set(rulesPath, { ...onlyScores, bracket });

    expect(linesIn(await show()).slice(2)).toEqual([
      inBracket(t('rounds.roundOf16'), t('rules.anyMatch'), 2),
      inBracket(t('rounds.quarterFinals'), t('rules.onlyRightMatch'), 6),
      inBracket(t('rounds.semiFinals'), t('rules.anyMatch'), 8),
      lastLines[0],
      lastLines[2],
    ]);
  });

  it('say nothing of a bracket that the pool does not play', async () => {
    answers.set(rulesPath, onlyScores);

    const html = await show();

    expect(linesIn(html)).toEqual([lineOf('exactScore', 10), lineOf('outcome', 5)]);
    expect(html).not.toContain(`>${t('bracket.title')}<`);
  });

  it('show the goal difference where it gives points, in Spanish too', async () => {
    testLocale.current = 'es';
    answers.set(rulesPath, { matchScores: { exactScore: 4, goalDifference: 3, outcome: 1 } });

    expect(linesIn(await show())).toEqual([
      lineOf('exactScore', 4),
      lineOf('goalDifference', 3),
      lineOf('outcome', 1),
    ]);
  });

  it('lead an admin to the page that changes them', async () => {
    const html = await show();

    expect(linksIn(html)).toEqual(['/p/k7qp4dxm', scoringPage, locksPage]);
    expect(textOf(html)).toContain(`${t('rules.what')} ${t('pool.edit')}`);
  });

  it('say when picks lock, and from when a change counts', async () => {
    const words = async (picksLock: Pool['picksLock']) => {
      answers.set(poolsPath, { items: [{ ...office, role: 'member', picksLock }] });
      return textOf(await show());
    };
    const section = (rule: string) =>
      [t('locks.title'), rule, t('locks.fromNextRound'), t('rules.ties')].join(' ');

    expect(await words({ at: 'kick_off' })).toContain(section(t('locks.atKickOff')));
    expect(await words({ at: 'round_start' })).toContain(section(t('locks.atRoundStart')));
    vi.setSystemTime('2027-01-02T08:00:00.000Z');
    const moment = 'Jun 14, 2026, 18:00';
    expect(await words(onDate)).toContain(section(t('locks.atDate', { moment })));
  });

  it('say who changed them last, and when', async () => {
    answers.set(changesPath, { items: [officeChanged], nextCursor: 'older' });
    expect(textOf(await show())).toContain(
      `${t('rules.what')} Last changed Dec 29, 2026 by Ada Lovelace. ${t('pool.edit')}`
    );
    expect(asked).toContain(`${changesPath}?limit=1&kind=rules_changed`);

    testLocale.current = 'es';
    answers.set(changesPath, { items: [{ ...officeChanged, by: null }] });
    expect(textOf(await show())).toContain(
      'Último cambio: 29 dic 2026, por alguien que ya no está en Gpool.'
    );
  });

  it('say what decides when two members have the same points', async () => {
    const html = await show();
    expect(html).toContain(`>${t('rules.ties')}</h2>`);
    expect(html).toContain(asHtml(t('rules.tiesText')));

    answers.set(rulesPath, { matchScores: { exactScore: 0, goalDifference: 3, outcome: 2 } });
    expect(await show()).toContain(asHtml(t('rules.tiesWithoutExact')));
  });
});

describe('changing the settings of a pool', () => {
  async function open(): Promise<string> {
    const { default: Settings } = await import('../p/[pool]/manage/settings/page.tsx');
    return render(await Settings(params));
  }

  function fieldsIn(html: string): (string | undefined)[] {
    const values = [...html.matchAll(/<input [^>]*/g)].map(
      ([input]) => / value="([^"]*)"/.exec(input)?.[1]
    );
    return [...values, /<textarea [^>]*>([^<]*)</.exec(html)?.[1]];
  }

  it('starts an admin from what the pool has, and says what never changes', async () => {
    const html = await open();

    expect(auth.requireUser).toHaveBeenCalledWith(settingsPage);
    expect(asked).toEqual([`${poolsPath}?limit=100`]);
    expect(linksIn(html)).toEqual(['/p/k7qp4dxm']);
    const season = 'European Championship 2028';
    expect(textOf(html)).toContain(`${t('nav.settings')} ${t('settings.follows', { season })}`);
    expect(fieldsIn(html)).toEqual([office.name, '20', office.note?.text]);
  });

  it('offers no limit below the people who are in the pool or ask to join', async () => {
    expect(await open()).toContain(asHtml(t('settings.limitHint', { least: 10, most: 200 })));

    const alone = { ...office, memberCount: 1, requestCount: 0, memberLimit: 200, note: null };
    answers.set(poolsPath, { items: [alone] });
    testLocale.current = 'es';
    const spanish = textsIn('es');

    const html = await open();

    expect(html).toContain(asHtml(spanish('settings.limitHint', { least: 2, most: 200 })));
    expect(fieldsIn(html)).toEqual([office.name, '200', '']);
    expect(linksIn(html)).toEqual(['/es/p/k7qp4dxm']);
  });

  it('leads anyone who is no admin back to the pool, without a question to the API', async () => {
    answers.set(poolsPath, { items: [{ ...office, role: 'member', requestCount: null }] });

    await expect(open()).rejects.toMatchObject({
      digest: expect.stringContaining(';/p/k7qp4dxm;'),
    });
    expect(asked).toEqual([`${poolsPath}?limit=100`]);
  });
});

describe('changing what the picks earn', () => {
  async function open(): Promise<string> {
    const { default: Scoring } = await import('../p/[pool]/manage/scoring/page.tsx');
    return render(await Scoring(params));
  }

  function chosenIn(html: string): string[] {
    const chosen = html.matchAll(/<input[^>]* checked=""[^>]* value="([^"]+)"/g);
    return [...chosen].map(([, set]) => set ?? '');
  }

  function numbersIn(html: string): number[] {
    const numbers = html.matchAll(/<input [^>]*type="text"[^>]* value="(\d+)"/g);
    return [...numbers].map(([, points]) => Number(points));
  }

  function bracketBoxIn(html: string): string | undefined {
    return html.match(/<input[^>]* name="bracket"[^>]*>/)?.[0];
  }

  it('starts an admin from the points of the pool, and says that every round counts again', async () => {
    const html = await open();

    expect(auth.requireUser).toHaveBeenCalledWith(scoringPage);
    expect(asked.toSorted()).toEqual(
      [`${poolsPath}?limit=100`, rulesPath, setsPath, roundsPath].toSorted()
    );
    expect(linksIn(html)).toEqual(['/p/k7qp4dxm']);
    expect(textOf(html)).toContain(`${t('scoring.title')} ${t('scoring.what')}`);
    expect(html).toContain(asHtml(t('scoring.everyRound')));
    expect(html).toContain(asHtml(t('scoring.everyRoundText')));
    expect(html).toMatch(/<form [^>]*method="post"/);
    expect(numbersIn(html)).toEqual([10, 0, 5, 6, 3, 8, 4, 10, 15, 5]);
    expect(bracketBoxIn(html)).toContain(' checked=""');
    expect(chosenIn(html)).toEqual(['classic']);
  });

  it('shows the points of the bracket only while the pool plays it', async () => {
    answers.set(rulesPath, onlyScores);

    const html = await open();

    expect(numbersIn(html)).toEqual([10, 0, 5]);
    expect(bracketBoxIn(html)).not.toContain('checked');
    expect(chosenIn(html)).toEqual([]);
  });

  it('offers no bracket in a season without a knockout, where Classic is its scores alone', async () => {
    answers.set(rulesPath, onlyScores);
    answers.set(roundsPath, { items: officeRounds.slice(0, 3) });

    const html = await open();

    expect(bracketBoxIn(html)).toBeUndefined();
    expect(html).not.toContain(`>${t('scoring.games')}<`);
    expect(numbersIn(html)).toEqual([10, 0, 5]);
    expect(chosenIn(html)).toEqual(['classic']);
  });

  it('marks no ready-made set for points that are nobody else’s, in Spanish too', async () => {
    testLocale.current = 'es';
    answers.set(rulesPath, { matchScores: { ...simple.matchScores, goalDifference: 1 } });
    const spanish = textsIn('es');

    const html = await open();

    expect(chosenIn(html)).toEqual([]);
    expect(html).toContain(asHtml(spanish('scoring.startFrom')));
    expect(linksIn(html)).toEqual(['/es/p/k7qp4dxm']);
  });

  it('leads anyone who is no admin to the rules, without a question to the API', async () => {
    answers.set(poolsPath, { items: [{ ...office, role: 'member', requestCount: null }] });

    await expect(open()).rejects.toMatchObject({
      digest: expect.stringContaining(';/p/k7qp4dxm/rules;'),
    });
    expect(asked).toEqual([`${poolsPath}?limit=100`]);
  });
});

describe('choosing when picks lock', () => {
  async function open(): Promise<string> {
    const { default: Locks } = await import('../p/[pool]/manage/locks/page.tsx');
    return render(await Locks(params), 'Europe/Madrid');
  }

  function chosenIn(html: string): string[] {
    const chosen = html.matchAll(/<input[^>]* checked=""[^>]* value="([^"]+)"/g);
    return [...chosen].map(([, lock]) => lock ?? '');
  }

  function dateIn(html: string): string | undefined {
    const [field = ''] = html.match(/<input[^>]* type="datetime-local"[^>]*>/) ?? [];
    return / value="([^"]*)"/.exec(field)?.[1];
  }

  it('starts an admin from the choice of the pool, and says from when a new one counts', async () => {
    const html = await open();

    expect(auth.requireUser).toHaveBeenCalledWith(locksPage);
    expect(asked).toEqual([`${poolsPath}?limit=100`]);
    expect(linksIn(html)).toEqual(['/p/k7qp4dxm']);
    expect(textOf(html)).toContain(`${t('locks.title')} ${t('locks.what')}`);
    expect(html).toContain(asHtml(t('locks.nextRound')));
    expect(html).toContain(asHtml(t('locks.nextRoundText')));
    for (const way of ['kickOff', 'roundStart', 'date'] as const) {
      expect(textOf(html)).toContain(`${t(`locks.${way}`)} ${t(`locks.${way}Text`)}`);
    }
    expect(chosenIn(html)).toEqual(['kick_off']);
    expect(dateIn(html)).toBe('');
  });

  it('shows the date by the clock of the person, in Spanish too', async () => {
    testLocale.current = 'es';
    answers.set(poolsPath, { items: [{ ...office, picksLock: onDate }] });
    const spanish = textsIn('es');

    const html = await open();

    expect(chosenIn(html)).toEqual(['date']);
    expect(dateIn(html)).toBe('2026-06-14T20:00');
    expect(html).toContain(asHtml(spanish('locks.dateLabel')));
    expect(linksIn(html)).toEqual(['/es/p/k7qp4dxm']);
  });

  it('leads anyone who is no admin to the rules, without a question to the API', async () => {
    answers.set(poolsPath, { items: [{ ...office, role: 'member', requestCount: null }] });

    await expect(open()).rejects.toMatchObject({
      digest: expect.stringContaining(';/p/k7qp4dxm/rules;'),
    });
    expect(asked).toEqual([`${poolsPath}?limit=100`]);
  });
});

describe('the standings of a pool', () => {
  async function show(view?: string | string[]): Promise<string> {
    const { default: Standings } = await import('../p/[pool]/standings/page.tsx');
    const searchParams = Promise.resolve(view === undefined ? {} : { view });
    return render(await Standings({ ...params, searchParams }));
  }

  function partOf(html: string, tag: 'ul' | 'table'): string {
    return textOf(html.slice(html.indexOf(`<${tag}`), html.indexOf(`</${tag}>`)));
  }

  function viewIn(html: string): string {
    return textOf(html.match(/<a[^>]* aria-current="page"[^>]*>[^<]*/)?.[0] ?? '');
  }

  const views = ['', '?view=round', '?view=game'].map((view) => `/p/k7qp4dxm/standings${view}`);

  function peopleIn(html: string): string[] {
    const links = linksIn(html);
    expect(links.slice(0, 3)).toEqual(views);
    return links.slice(3);
  }

  function pagesOf(members: readonly Standing[], round = ''): string[] {
    const pages = members.map(({ id }) => `/p/k7qp4dxm/standings/${id}${round}`);
    return [...pages, ...pages];
  }

  it('count every member over the whole season, and mark your own line', async () => {
    const html = await show();

    expect(auth.requireUser).toHaveBeenCalledWith('/p/k7qp4dxm/standings');
    expect(viewIn(html)).toBe(t('standings.overall'));
    expect(partOf(html, 'table')).toBe(
      [
        'Members by points Place Movement Member Exact scores Right winners Points',
        '1 Same place Cleo Duarte 3 5 55',
        '2 Same place Ada Lovelace (you) 3 3 45',
        '3 1 Up one place Ben Carter 1 4 30',
        '3 Same place Dani Etxeberria 1 4 30',
        '5 1 Down one place Eva Sanz 0 2 10',
        '6 Same place Fay Oduya 0 0 0',
      ].join(' ')
    );
    expect(partOf(html, 'ul')).toBe(
      [
        '1 Same place Cleo Duarte 55',
        '2 Same place Ada Lovelace (you) 45',
        '3 1 Up one place Ben Carter 30',
        '3 Same place Dani Etxeberria 30',
        '5 1 Down one place Eva Sanz 10',
        '6 Same place Fay Oduya 0',
      ].join(' ')
    );
    expect(html.match(/aria-current="true"/g)).toHaveLength(2);
    expect(textOf(html)).toContain(t('standings.ties'));
  });

  it('show no movement until a second round has given points', async () => {
    const members = officeStandings.members.map((member) => ({ ...member, movement: null }));
    answers.set(standingsPath, { ...officeStandings, members });

    const html = await show();

    expect(partOf(html, 'table')).toContain('Place Member Exact scores');
    expect(partOf(html, 'ul')).toContain('1 Cleo Duarte 55 2 Ada Lovelace (you) 45');
    expect(html).not.toContain('ds-movement');
  });

  it('say what decides between equals where the exact score gives nothing', async () => {
    answers.set(rulesPath, { matchScores: { exactScore: 0, goalDifference: 0, outcome: 1 } });

    expect(textOf(await show())).toContain(t('standings.tiesWithoutExact'));
  });

  it('lead to the page of each member, from the list and from the table', async () => {
    expect(peopleIn(await show())).toEqual(pagesOf(officeStandings.members));
    expect(asked).not.toContain(roundsPath);
  });

  it('say what the latest round gave to each one, and name that round', async () => {
    const html = await show('round');

    expect(auth.requireUser).toHaveBeenCalledWith('/p/k7qp4dxm/standings?view=round');
    expect(viewIn(html)).toBe(t('standings.thisRound'));
    expect(html).toContain(`>${t('rounds.matchday', { number: 2 })}</h2>`);
    expect(partOf(html, 'ul')).toBe(
      [
        '1 Ben Carter +20',
        '2 Ada Lovelace (you) +15',
        '3 Cleo Duarte +5',
        '3 Dani Etxeberria +5',
        '5 Eva Sanz 0',
        '5 Fay Oduya 0',
      ].join(' ')
    );
    expect(partOf(html, 'table')).toContain('1 Ben Carter 1 2 +20');
    expect(html).not.toContain('ds-movement');
  });

  it('lead to that round of each member, also once the next one is nearer', async () => {
    const latestRound = officeStandings.latestRound as NonNullable<Standings['latestRound']>;
    expect(peopleIn(await show('round'))).toEqual(pagesOf(latestRound.members));

    const [firstRound] = officeRounds as [PoolRound];
    answers.set(standingsPath, {
      ...officeStandings,
      latestRound: { ...latestRound, id: firstRound.id, position: firstRound.position },
    });
    expect(peopleIn(await show('round'))).toEqual(pagesOf(latestRound.members, '?round=1'));
  });

  it('say what each game gave to each one, beside the points in all', async () => {
    answers.set(standingsPath, knockoutStandings);

    const html = await show('game');

    expect(auth.requireUser).toHaveBeenCalledWith('/p/k7qp4dxm/standings?view=game');
    expect(viewIn(html)).toBe(t('standings.byGame'));
    expect(titleIn(html)).toBe(
      tabTitle('en', t('nav.standings'), t('standings.byGame'), office.name)
    );
    expect(partOf(html, 'table')).toContain(
      [
        'By game Place Movement Member Match scores Bracket Points',
        '1 Same place Ada Lovelace (you) 65 34 99',
        '2 Same place Cleo Duarte 75 14 89',
        '3 1 Up one place Ben Carter 40 31 71',
      ].join(' ')
    );
    expect(partOf(html, 'ul')).toContain(
      [
        '1 Same place Ada Lovelace (you) Match scores: 65 · Bracket: 34 99',
        '2 Same place Cleo Duarte Match scores: 75 · Bracket: 14 89',
      ].join(' ')
    );
    expect(html).toContain(`${t('rules.matchScores')}:\u00A065 · ${t('bracket.title')}:\u00A034<`);
    expect(peopleIn(html)).toEqual(pagesOf(knockoutStandings.members));
    expect(asked).not.toContain(roundsPath);
  });

  it('count a member for whom the bracket has no points yet as 0', async () => {
    const members = officeStandings.members.map((member) => ({ ...member, bracket: null }));
    answers.set(standingsPath, { ...officeStandings, members });

    expect(partOf(await show('game'), 'ul')).toContain(
      '1 Same place Cleo Duarte Match scores: 55 · Bracket: 0 55'
    );
  });

  it('are the overall ones for a view that is not there', async () => {
    for (const view of ['games', ['round', 'round']]) {
      expect(viewIn(await show(view))).toBe(t('standings.overall'));
    }
  });

  it('are not split by game where the pool plays only one', async () => {
    answers.set(poolsPath, { items: [withoutBracket] });
    answers.set(rulesPath, onlyScores);

    const html = await show('game');

    expect(viewIn(html)).toBe(t('standings.overall'));
    expect(linksIn(html).slice(0, 2)).toEqual(views.slice(0, 2));
    expect(linksIn(html)).not.toContain(views[2]);
    expect(html).not.toContain(asHtml(t('standings.byGame')));
  });

  it('count the right goal differences where they give points, in Spanish too', async () => {
    testLocale.current = 'es';
    answers.set(rulesPath, fourThreeTwo);
    answers.set(standingsPath, {
      ...officeStandings,
      members: officeStandings.members.map((member, index) => ({
        ...member,
        matchScores: { exactScore: 2, goalDifference: 1, outcome: 4 },
        points: 1234,
        movement: 2 - 4 * index,
      })),
    });

    const html = await show();

    expect(partOf(html, 'table')).toContain(
      [
        'Miembros por puntos Puesto Movimiento Miembro Exactos Diferencias Ganadores Puntos',
        '1 2 Sube 2 puestos Cleo Duarte 2 1 4 1234',
        '2 2 Baja 2 puestos Ada Lovelace (tú) 2 1 4 1234',
      ].join(' ')
    );
  });

  it('say so while no match has a result', async () => {
    answers.set(standingsPath, noStandings);

    for (const view of [undefined, 'round']) {
      const html = await show(view);

      expect(html).toContain(asHtml(t('standings.emptyTitle')));
      expect(html).toContain(asHtml(t('standings.emptyText')));
      expect(html).not.toContain('<table');
      expect(linksIn(html)).toEqual([]);
    }
  });
});

describe('the members of a pool', () => {
  async function show(): Promise<string> {
    const { default: Members } = await import('../p/[pool]/members/page.tsx');
    return render(await Members(params));
  }

  it('are all listed, with the link that invites and those who ask to join', async () => {
    const html = await show();

    expect(auth.requireUser).toHaveBeenCalledWith('/p/k7qp4dxm/members');
    expect(asked).toContain(`${membersPath}?limit=100`);
    expect(asked).toContain(`${requestsPath}?limit=100`);
    expect(linksIn(html)).toEqual([
      '/p/k7qp4dxm',
      ...firstMembers.map(({ id }) => `/p/k7qp4dxm/members/${id}`),
      '/account#pools',
    ]);
    expect(html).toContain('value="gpool.example.com/join?code=H3KM-7QPA"');
    expect(html).toContain(asHtml(t('members.canAsk', { code: 'H3KM-7QPA' })));
    expect(textOf(html)).toContain('Gil Navarro Asked Dec 28, 21:00');
    expect(textOf(html)).toContain('Hana Ito Asked Dec 28, 21:00');
    expect(textOf(html)).toContain('Ada Lovelace (you) Joined Dec 28, 2026 Admin');
    expect(textOf(html)).toContain('Ben Carter Joined Dec 28, 2026');
    expect(html.match(/ds-pill/g)).toHaveLength(1);
  });

  it('show an admin nothing about requests while nobody asks', async () => {
    answers.set(requestsPath, { items: [] });

    const html = await show();

    expect(html).toContain(asHtml(t('members.how')));
    expect(html).not.toContain(asHtml(t('members.asking')));
  });

  it('tell an admin when there is no room left, and lead to the limit unless it is the highest', async () => {
    const full = { ...office, memberLimit: 10 };
    answers.set(poolsPath, { items: [full] });
    const html = await show();
    expect(html).toContain(asHtml(t('members.full')));
    expect(html).toContain(asHtml(t('members.fullText', { limit: 10 })));
    expect(linksIn(html)).toContain(settingsPage);

    answers.set(poolsPath, { items: [{ ...full, memberLimit: 11 }] });
    expect(await show()).not.toContain(asHtml(t('members.full')));

    answers.set(poolsPath, { items: [{ ...office, memberCount: 198, memberLimit: 200 }] });
    const highest = await show();
    expect(highest).toContain(asHtml(t('members.fullText', { limit: 200 })));
    expect(linksIn(highest)).not.toContain(settingsPage);

    answers.set(poolsPath, {
      items: [{ ...full, role: 'member', memberCount: 10, requestCount: null }],
    });
    expect(await show()).not.toContain(asHtml(t('members.full')));
  });

  it('are there for every member, who may pass the link on and change nothing, in Spanish too', async () => {
    testLocale.current = 'es';
    const joining = 'at_once';
    const member = { ...office, joining, role: 'member', requestCount: null };
    answers.set(poolsPath, { items: [member] });
    const spanish = textsIn('es');

    const html = await show();

    expect(asked).not.toContain(`${requestsPath}?limit=100`);
    expect(linksIn(html)).toEqual([
      '/es/p/k7qp4dxm',
      ...firstMembers.map(({ id }) => `/es/p/k7qp4dxm/standings/${id}`),
      '/es/account#pools',
    ]);
    expect(html).toContain('value="gpool.example.com/es/join?code=H3KM-7QPA"');
    expect(html).toContain(asHtml(spanish('members.canJoin', { code: 'H3KM-7QPA' })));
    expect(html).toContain(asHtml(spanish('members.copy')));
    expect(html).not.toContain(asHtml(spanish('members.how')));
    expect(html).not.toContain(asHtml(spanish('members.newLink')));
    expect(html).not.toContain(asHtml(spanish('members.asking')));
  });
});

describe('the page of one member', () => {
  async function open({ id }: Pick<PoolMember, 'id'>, zone?: string): Promise<string> {
    const { default: Member } = await import('../p/[pool]/members/[memberId]/page.tsx');
    const both = Promise.resolve({ pool: office.shortId, memberId: id });
    return render(await Member({ params: both }), zone);
  }

  beforeEach(() => {
    for (const member of firstMembers) {
      answers.set(`${membersPath}/${member.id}`, member);
    }
  });

  it('lets an admin change what somebody may do, and remove them', async () => {
    const html = await open(ben);

    expect(auth.requireUser).toHaveBeenCalledWith(`/p/k7qp4dxm/members/${ben.id}`);
    expect(linksIn(html)).toEqual([
      '/p/k7qp4dxm',
      '/p/k7qp4dxm/members',
      `/p/k7qp4dxm/standings/${ben.id}`,
    ]);
    expect(textOf(html)).toContain(`Ben Carter Joined Dec 28, 2026 ${t('member.picksAndPoints')}`);
    expect(html).toContain(asHtml(t('member.adminMay')));
    expect(html).toContain(asHtml(t('member.remove')));
    expect(html).not.toContain(asHtml(t('members.wantToLeave')));
  });

  it('lets an admin stop being one while there is another, and shows the way out', async () => {
    answers.set(poolsPath, { items: [{ ...office, adminCount: 2 }] });

    const html = await open(ada);

    expect(textOf(html)).toContain('Ada Lovelace (you) Joined Dec 28, 2026');
    expect(html).toContain(asHtml(t('member.stop')));
    expect(html).not.toContain(asHtml(t('member.onlyAdmin')));
    expect(html).not.toContain(asHtml(t('member.remove')));
    expect(linksIn(html).at(-1)).toBe('/account#pools');
  });

  it('says to the only admin why they cannot stop, in Spanish too', async () => {
    testLocale.current = 'es';
    const spanish = textsIn('es');

    const html = await open(ada, 'Europe/Madrid');

    expect(textOf(html)).toContain('Ada Lovelace (tú) Entró: 28 dic 2026');
    expect(html).toContain(asHtml(spanish('member.onlyAdmin')));
    expect(html).not.toContain(asHtml(spanish('member.stop')));
    expect(linksIn(html).at(-1)).toBe('/es/account#pools');
  });

  it('leads anyone who is no admin back to all members, without a question to the API', async () => {
    answers.set(poolsPath, { items: [{ ...office, role: 'member', requestCount: null }] });

    await expect(open(ben)).rejects.toMatchObject({
      digest: expect.stringContaining(';/p/k7qp4dxm/members;'),
    });
    expect(asked).toEqual([`${poolsPath}?limit=100`]);
  });

  it('leads an admin back to all members once somebody is not in the pool any more', async () => {
    answers.set(`${membersPath}/${ben.id}`, 404);

    await expect(open(ben)).rejects.toMatchObject({
      digest: expect.stringContaining(';/p/k7qp4dxm/members;'),
    });
  });
});

describe('your account', () => {
  async function open(): Promise<string> {
    const { default: Account } = await import('../account/page.tsx');
    return render(await Account());
  }

  it('shows who is signed in, with passkeys, two-factor, signing out and deletion', async () => {
    const html = await open();

    expect(auth.requireUser).toHaveBeenCalledWith('/account');
    expect(textOf(html)).toContain('Your account Ada Lovelace, ada@example.com');
    expect(html).toContain(asHtml(t('account.addPasskey')));
    expect(html).toContain(asHtml(t('account.turnOn')));
    expect(html).toContain(asHtml(t('account.signOut')));
    expect(html).toContain(asHtml(t('account.delete')));
  });

  it('lists your pools, each with the way out of it', async () => {
    const html = await open();

    expect(html).toContain(`<section id="pools" tabindex="-1"`);
    expect(textOf(html)).toContain(
      `Office pool Admin European Championship 2028 · 8 members ${t('leaving.start')}`
    );
    expect(textOf(html)).toContain(
      `La familia del domingo First Division 2028-29 · One member ${t('leaving.start')}`
    );
  });

  it('asks who becomes the admin only of the pools that you run alone', async () => {
    const shared: Pool = { ...office, id: family.id, adminCount: 2 };
    answers.set(poolsPath, { items: [office, shared] });

    await open();

    expect(asked).toEqual([`${poolsPath}?limit=100`, `${membersPath}?limit=2`]);
  });

  it('says so when you are in none, in Spanish too', async () => {
    testLocale.current = 'es';
    answers.set(poolsPath, { items: [] });
    const spanish = textsIn('es');

    const html = await open();

    expect(textOf(html)).toContain(`${spanish('pools.title')} ${spanish('leaving.none')}`);
    expect(html).not.toContain(asHtml(spanish('leaving.start')));
  });
});

describe('an invitation', () => {
  async function open(code = 'K7QP-4DXM'): Promise<string> {
    const { default: Invited } = await import('../../(sign-in)/join/page.tsx');
    return render(await Invited({ searchParams: Promise.resolve({ code }) }));
  }

  function invite(changes: Partial<Invitation>): void {
    answers.set(invitationPath, { items: [{ ...toOffice, ...changes }] });
  }

  it('shows its pool to a visitor, and the ways to an account that lead back to it', async () => {
    auth.signedInUser.mockResolvedValue(null);

    const html = await open();

    expect(asked).toEqual(['/api/v1/invitations?code=K7QP4DXM']);
    expect(html).toContain(
      `<h1 class="ds-sign-in-frame__title">${asHtml(t('invitation.title'))}</h1>`
    );
    expect(html).not.toContain('ds-sign-in-frame__foot');
    const inShort = rulesInShort('en', { exactScoreInShort: 10, outcomeInShort: 5 });
    expect(textOf(html)).toContain(
      `Office pool European Championship 2028 · 8 members · run by Ada Lovelace ${inShort} ${t('rules.bracketToo')}`
    );
    expect(linksIn(html)).toEqual([
      '/',
      '/sign-up?next=%2Fjoin%3Fcode%3DK7QP-4DXM',
      '/sign-in?next=%2Fjoin%3Fcode%3DK7QP-4DXM',
    ]);
    expect(html).toContain(asHtml(t('invitation.ask', { pool: office.name })));
    expect(html).toContain(asHtml(t('invitation.accountThenAdmin')));

    answers.set(invitationPath, { items: [toFamily] });
    const other = await open();
    expect(other).toContain(asHtml(t('invitation.join', { pool: family.name })));
    expect(other).toContain(asHtml(t('invitation.accountFirst')));
    const theirs = { exactScoreInShort: 4, goalDifferenceInShort: 3, outcomeInShort: 2 };
    expect(textOf(other)).toContain(
      `One member · run by Cleo Duarte and Dani Etxeberria ${rulesInShort('en', theirs)}`
    );
  });

  it('lets someone signed in ask or join right there, and says who that is, in Spanish too', async () => {
    testLocale.current = 'es';
    const spanish = textsIn('es');

    const asks = await open();
    const whoItIs = asHtml(spanish('invitation.signedInAs', { name: 'Ada Lovelace' }));
    expect(asks).toContain(`<p class="ds-sign-in-frame__foot">${whoItIs}</p>`);
    expect(asks).toContain(asHtml(spanish('invitation.ask', { pool: office.name })));
    expect(asks).toContain(asHtml(spanish('invitation.adminDecides')));
    expect(linksIn(asks)).toEqual(['/es']);

    invite({ joining: 'at_once', standing: 'asked' });
    const joins = await open();
    expect(joins).toContain(asHtml(spanish('invitation.join', { pool: office.name })));
    expect(joins).not.toContain(asHtml(spanish('invitation.adminDecides')));
  });

  it('says that the question is with the admins, and when the pool has no room', async () => {
    invite({ standing: 'asked' });
    const waiting = await open();
    expect(waiting).toContain(asHtml(t('invitation.asked')));
    expect(waiting).not.toContain('<button');

    invite({ full: true });
    const full = await open();
    expect(full).toContain(asHtml(t('invitation.full')));
    expect(full).not.toContain('<button');
    expect(linksIn(full)).toEqual(['/']);
  });

  it('leads somebody signed out to sign in where there is no room, because they may be in it', async () => {
    auth.signedInUser.mockResolvedValue(null);
    invite({ full: true });

    const html = await open();

    expect(html).toContain(asHtml(t('invitation.full')));
    expect(html).toContain(asHtml(t('invitation.haveAccount')));
    expect(linksIn(html)).toEqual(['/', '/sign-in?next=%2Fjoin%3Fcode%3DK7QP-4DXM']);
  });

  it('sends a member on to the pool', async () => {
    invite({ standing: 'member', shortId: office.shortId });

    await expect(open()).rejects.toMatchObject({
      digest: expect.stringContaining(';/p/k7qp4dxm/matches;'),
    });
  });

  it('is found by a code with spaces, and by nothing that is no code', async () => {
    await open('k7qp 4dxm');
    expect(asked).toEqual(['/api/v1/invitations?code=K7QP4DXM']);

    answers.set(invitationPath, { items: [] });
    await expect(open('zzzz')).rejects.toHaveProperty('digest', 'NEXT_HTTP_ERROR_FALLBACK;404');
  });

  it('asks for the code when the address has none', async () => {
    for (const code of ['', ' - ']) {
      await expect(open(code)).rejects.toMatchObject({
        digest: expect.stringContaining(';/pools/join;'),
      });
    }
    expect(asked).toEqual([]);
  });

  it('names its pool where the link is shown in a chat, and stays out of search engines', async () => {
    const { generateMetadata } = await import('../../(sign-in)/join/page.tsx');
    const searchParams = Promise.resolve({ code: 'K7QP-4DXM' });

    expect(await generateMetadata({ searchParams })).toEqual({
      title: 'Join Office pool on Gpool',
      description: 'European Championship 2028 · 8 members',
      robots: { index: false },
    });
  });

  it('leads on to typing another code when the link is gone', async () => {
    const { default: LinkIsGone } = await import('../../(sign-in)/join/not-found.tsx');

    const html = render(await LinkIsGone());

    expect(html).toContain(
      `<h1 class="ds-sign-in-frame__title">${asHtml(t('invitation.goneTitle'))}</h1>`
    );
    expect(linksIn(html)).toEqual(['/', '/pools/join']);
  });
});

describe('typing a code', () => {
  async function show(): Promise<string> {
    const { default: Join } = await import('./join/page.tsx');
    return render(await Join());
  }

  it('is there for everyone, with the way back to the pools for someone signed in', async () => {
    const html = await show();
    expect(html).toContain('name="code"');
    expect(linksIn(html)).toEqual(['/pools']);

    auth.signedInUser.mockResolvedValue(null);
    expect(linksIn(await show())).toEqual([]);
  });
});

describe('the history of a pool', () => {
  async function show(search: { readonly cursor?: string } = {}, zone?: string): Promise<string> {
    const { default: History } = await import('../p/[pool]/history/page.tsx');
    return render(await History({ ...params, searchParams: Promise.resolve(search) }), zone);
  }

  it('shows each change with its time, and with its year once that year is over', async () => {
    vi.setSystemTime('2027-01-02T08:00:00.000Z');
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
    const gone = { ...officeMade, by: null };
    answers.set(changesPath, {
      items: [gone, { ...gone, id: family.id, kind: 'admin_passed_on' }],
    });
    const spanish = textsIn('es');
    const name = spanish('history.someone');

    const html = await show({ cursor: 'older' });

    expect(asked).toContain(`${changesPath}?limit=50&cursor=older`);
    expect(html).toContain(asHtml(spanish('history.poolMade', { name })));
    expect(html).toContain(asHtml(spanish('history.adminPassedOn', { name })));
    expect(linksIn(html)).toEqual(['/es/p/k7qp4dxm']);
  });

  it.each([
    [{ kind: 'member_joined' }, 'Ada Lovelace joined the pool.'],
    [{ kind: 'member_let_in', about: 'Gil Navarro' }, 'Ada Lovelace let Gil Navarro in.'],
    [{ kind: 'member_let_in' }, 'Ada Lovelace let in someone who has since left Gpool.'],
    [{ kind: 'joining_at_once' }, 'Ada Lovelace changed how people join: at once.'],
    [{ kind: 'joining_after_approval' }, 'changed how people join: an admin decides.'],
    [{ kind: 'link_replaced' }, 'Ada Lovelace made a new invite link.'],
    [{ kind: 'admin_passed_on', by: null, about: 'Ben Carter' }, 'Ben Carter became an admin'],
    [{ kind: 'member_left' }, 'Ada Lovelace left the pool.'],
    [{ kind: 'member_removed', about: 'Ben Carter' }, 'Ada Lovelace removed Ben Carter.'],
    [{ kind: 'member_removed' }, 'Ada Lovelace removed someone who has since left Gpool.'],
    [{ kind: 'admin_named', about: 'Ben Carter' }, 'gave the admin role to Ben Carter.'],
    [{ kind: 'admin_revoked', about: 'Ben Carter' }, 'took the admin role from Ben Carter.'],
    [{ kind: 'admin_stepped_down' }, 'Ada Lovelace stopped being an admin.'],
    [
      officeChanged,
      'Ada Lovelace changed Exact score from 4 to 10, Right goal difference from 3 to 0, and Right winner or draw from 2 to 5, for every round.',
    ],
    [
      { kind: 'rules_changed', by: null, rules: { before: classic, after: lessForTheWinner } },
      'Someone who has left Gpool changed Right winner or draw from 5 to 4, for every round.',
    ],
    [
      { kind: 'name_changed', name: { before: 'Office pool', after: 'Pool & friends' } },
      'Ada Lovelace renamed the pool from “Office pool” to “Pool &amp; friends”.',
    ],
    [
      { kind: 'limit_changed', memberLimit: { before: 200, after: 20 } },
      'Ada Lovelace changed the member limit from 200 to 20.',
    ],
    [
      {
        kind: 'lock_changed',
        picksLock: { before: { at: 'kick_off' }, after: { at: 'round_start' } },
      },
      'Ada Lovelace changed when picks lock from “At each kick-off” to “At the first kick-off of each round”.',
    ],
    [
      { kind: 'lock_changed', by: null, picksLock: { before: onDate, after: { at: 'kick_off' } } },
      'Someone who has left Gpool changed when picks lock from “On Jun 14, 18:00” to “At each kick-off”.',
    ],
    [{ kind: 'note_pinned' }, 'Ada Lovelace pinned a note.'],
    [{ kind: 'note_removed', by: null }, 'Someone who has left Gpool took the pinned note away.'],
  ] satisfies [Partial<PoolChange>, string][])('puts %j into words', async (change, words) => {
    answers.set(changesPath, { items: [{ ...officeMade, ...change }] });

    expect(textOf(await show())).toContain(words);
  });

  const moreInBracket: Rules = {
    ...classic,
    bracket: { ...bracketPoints, semiFinals: { exactMatch: 9, rightRound: 4 }, champion: 20 },
  };

  it.each([
    [onlyScores, classic, 'Ada Lovelace turned on the bracket.'],
    [classic, onlyScores, 'Ada Lovelace turned off the bracket.'],
    [
      fourThreeTwo,
      classic,
      'Ada Lovelace turned on the bracket. Ada Lovelace changed Exact score from 4 to 10, Right goal difference from 3 to 0, and Right winner or draw from 2 to 5, for every round.',
    ],
    [
      classic,
      moreInBracket,
      'Ada Lovelace changed Semi-finals (right match) from 8 to 9 and Champion from 15 to 20, for every round.',
    ],
  ])('says of the bracket only what changed, from %j to %j', async (before, after, words) => {
    const rules = { before, after };
    answers.set(changesPath, { items: [{ ...officeMade, kind: 'rules_changed', rules }] });

    const [, told] = (await show()).match(/<\/time>(.*?)<\/li>/) ?? [];

    expect(textOf(told ?? '')).toBe(words);
  });
});

describe('a pool that is not yours', () => {
  it('says that you may be out of it, and leads to your pools', async () => {
    const { default: NoPoolOfYours } = await import('../p/[pool]/not-found.tsx');

    const html = render(await NoPoolOfYours());

    expect(html).toContain(asHtml(t('notFound.title')));
    expect(html).toContain(asHtml(t('pools.notYours')));
    expect(linksIn(html)).toEqual(['/pools']);
  });
});

describe('the places of a pool', () => {
  it('answer 404 to someone who is not in the pool', async () => {
    const { default: Matches } = await import('../p/[pool]/matches/page.tsx');
    answers.set(poolsPath, { items: [family] });
    const searchParams = Promise.resolve({});

    await expect(Matches({ ...params, searchParams })).rejects.toHaveProperty(
      'digest',
      'NEXT_HTTP_ERROR_FALLBACK;404'
    );
  });
});
