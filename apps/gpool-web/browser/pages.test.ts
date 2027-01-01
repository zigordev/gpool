import { type ChildProcess, spawn } from 'node:child_process';
import { lookup } from 'node:dns/promises';
import { existsSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { createRequire } from 'node:module';
import {
  type AddressInfo,
  createServer as createTcpServer,
  type Server as TcpServer,
} from 'node:net';
import { join } from 'node:path';
import { json } from 'node:stream/consumers';
import { fileURLToPath } from 'node:url';
import AxeBuilder from '@axe-core/playwright';
import {
  type Browser,
  type BrowserContext,
  type BrowserContextOptions,
  chromium,
  type Locator,
  type Page,
} from 'playwright';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { ReadyBracket } from '../src/lib/brackets.ts';
import {
  type Invitation,
  joinPath,
  memberPath,
  type Pool,
  type PoolMatch,
  type PoolMember,
  type PoolRound,
  poolHome,
  poolMatchPath,
  poolPath,
} from '../src/lib/pools.ts';
import type { Score } from '../src/lib/results.ts';
import { bracketPath, standingPage } from '../src/lib/round-choice.ts';
import {
  type MatchesReading,
  matchPath,
  type PlayersReading,
  roundPath,
  type TeamsReading,
  teamPath,
  titleOf,
} from '../src/lib/seasons.ts';
import { halfBracket, locked, matchId, teamId } from '../test/brackets.ts';
import { listening } from '../test/listening.ts';
import {
  alsoTonight,
  bensFirstRound,
  bensRound,
  croatia,
  familyRound,
  familyRounds,
  hungary,
  lockedRounds,
  lockingAt,
  missingMatch,
  officeEmptyRound,
  officeFinal,
  officeFirstRound,
  officeNextRound,
  officeRound,
  officeRounds,
  officeSemiFinals,
  openMatch,
  playedMatch,
  roundsDueTogether,
  startedMatch,
} from '../test/picks.ts';
import {
  askers,
  classic,
  family,
  firstMembers,
  fourThreeTwo,
  knockoutStandings,
  noStandings,
  office,
  officeMade,
  officeStandings,
  openSeasons,
  ruleSets,
  toFamily,
  toOffice,
} from '../test/pools.ts';
import {
  euro,
  final,
  finalDetail,
  finals,
  league,
  listed,
  matchesReading,
  opener,
  openerDetail,
  pedri,
  portugal,
  semiFinal,
  semiFinalDetail,
  simon,
  spain,
  squadOfPortugal,
  squadOfSpain,
} from '../test/seasons.ts';
import { asHtml, tabTitle, textsIn } from '../test/texts.ts';

declare global {
  interface Window {
    blockedByPolicy: string[];
    ranWithoutNonce?: boolean;
    titles: string[];
  }
}

const folder = fileURLToPath(new URL('..', import.meta.url));
const next = createRequire(import.meta.url).resolve('next/dist/bin/next');
const sessionCookie = 'gpool.session_token';
const signedInNow = `${sessionCookie}=stand-in; Path=/; HttpOnly`;
const withSecondStep = 'grace@example.com';

const session = {
  user: {
    id: '01938c2e-0000-7000-8000-000000000001',
    email: 'ada@example.com',
    name: 'Ada Lovelace',
    emailVerified: true,
    image: null,
    createdAt: '2026-11-25T10:00:00.000Z',
    updatedAt: '2026-11-25T10:00:00.000Z',
  },
  session: {
    id: '01938c2e-0000-7000-8000-000000000002',
    userId: '01938c2e-0000-7000-8000-000000000001',
    expiresAt: '2026-12-02T10:00:00.000Z',
    createdAt: '2026-11-25T10:00:00.000Z',
    updatedAt: '2026-11-25T10:00:00.000Z',
  },
};

const teamsReading: TeamsReading = {
  teams: [
    { groupId: spain.groupId, names: { en: 'Croatia', es: 'Croacia' }, country: true },
    { groupId: spain.groupId, names: { en: 'Spian', es: 'Spian' }, country: false },
  ],
  problems: [{ line: 2, text: 'Z', code: 'group_unknown' }],
};

const playersReading: PlayersReading = {
  players: [
    { name: 'Joan García', position: 'goalkeeper', shirtNumber: 13 },
    { name: 'Pau Cubarsí', position: 'defender', shirtNumber: null },
  ],
  problems: [{ line: 3, text: 'Reserves', code: 'position_unknown' }],
};

const calendarReading: MatchesReading = {
  ...matchesReading,
  problems: [{ line: 4, text: 'Spain - Italy', code: 'time_missing' }],
};

const forKeepers = new Map<string, unknown>([
  [`/api/v1/seasons/${euro.id}`, euro],
  [`/api/v1/seasons/${league.id}`, league],
  [`/api/v1/seasons/${euro.id}/read-teams`, teamsReading],
  [`/api/v1/seasons/${euro.id}/read-matches`, calendarReading],
  [`/api/v1/teams/${spain.id}`, squadOfSpain],
  [`/api/v1/teams/${portugal.id}`, squadOfPortugal],
  [`/api/v1/teams/${spain.id}/read-players`, playersReading],
  [`/api/v1/rounds/${finals.id}`, finals],
  [`/api/v1/matches/${opener.id}`, openerDetail],
  [`/api/v1/matches/${semiFinal.id}`, semiFinalDetail],
  [`/api/v1/matches/${final.id}`, finalDetail],
]);

const [ada, ben] = firstMembers as [PoolMember, PoolMember];
const theOffice = `/api/v1/pools/${office.id}`;
const membersOfOffice = `${theOffice}/members`;
const rulesOfOffice = `${theOffice}/rules`;
const bracketOfOffice = `${theOffice}/bracket-picks`;
const standingsOfOffice = `${theOffice}/standings`;
const settings = poolPath(office.shortId, '/manage/settings');
const scoring = poolPath(office.shortId, '/manage/scoring');
const locks = poolPath(office.shortId, '/manage/locks');
const spanish = textsIn('es');

function answersFor({ id }: PoolMatch): string {
  return `/api/v1/pools/${office.id}/matches/${id}`;
}

function roundOf(pool: Pool, round: PoolRound, member: PoolMember): string {
  return `/api/v1/pools/${pool.id}/rounds/${round.id}?memberId=${member.id}`;
}

function pageOf(member: PoolMember, pool = office): string {
  return poolPath(pool.shortId, standingPage(member.id).at);
}

const forMembers = new Map<string, unknown>([
  [membersOfOffice, { items: firstMembers }],
  [`${membersOfOffice}/${ada.id}`, ada],
  [`${membersOfOffice}/${ben.id}`, ben],
  [`/api/v1/pools/${office.id}/changes`, { items: [officeMade], nextCursor: 'older' }],
  [`/api/v1/pools/${office.id}/requests`, { items: askers }],
  [rulesOfOffice, classic],
  [bracketOfOffice, halfBracket],
  [standingsOfOffice, officeStandings],
  [`/api/v1/pools/${office.id}/rounds`, { items: officeRounds }],
  [`/api/v1/pools/${office.id}/rounds/${officeFirstRound.id}`, officeFirstRound],
  [`/api/v1/pools/${office.id}/rounds/${officeRound.id}`, officeRound],
  [`/api/v1/pools/${office.id}/rounds/${officeNextRound.id}`, officeNextRound],
  [`/api/v1/pools/${office.id}/rounds/${officeEmptyRound.id}`, officeEmptyRound],
  [`/api/v1/pools/${office.id}/rounds/${officeSemiFinals.id}`, officeSemiFinals],
  [roundOf(office, officeRound, ada), officeRound],
  [roundOf(office, officeFinal, ada), officeFinal],
  [roundOf(office, bensFirstRound, ben), bensFirstRound],
  [roundOf(office, bensRound, ben), bensRound],
  [answersFor(playedMatch), playedMatch],
  [answersFor(startedMatch), startedMatch],
  [answersFor(openMatch), openMatch],
  [answersFor(missingMatch), missingMatch],
  [`/api/v1/pools/${family.id}/members`, { items: [ada] }],
  [`/api/v1/pools/${family.id}/members/${ada.id}`, ada],
  [`/api/v1/pools/${family.id}/changes`, { items: [officeMade] }],
  [`/api/v1/pools/${family.id}/rules`, fourThreeTwo],
  [`/api/v1/pools/${family.id}/standings`, noStandings],
  [`/api/v1/pools/${family.id}/rounds`, { items: familyRounds }],
  [`/api/v1/pools/${family.id}/rounds/${familyRound.id}`, familyRound],
  [roundOf(family, familyRound, ada), familyRound],
]);

const onePool = /^\/api\/v1\/pools\/[^/]+$/;
const picksOfOffice = `/api/v1/pools/${office.id}/score-picks/`;
const partOfBracket = new RegExp(`^${theOffice}/(group|winner)-picks/([^/]+)$`);

const invitations = new Map<string, Invitation>([
  [office.inviteCode, toOffice],
  [family.inviteCode, toFamily],
]);

type Visitor = 'nobody' | 'newcomer' | 'person' | 'keeper';

interface Visit {
  readonly path: string;
  readonly as: Visitor;
  readonly status: number;
}

const visits: readonly Visit[] = [
  { path: '/', as: 'nobody', status: 200 },
  { path: '/sign-in', as: 'nobody', status: 200 },
  { path: '/sign-up', as: 'nobody', status: 200 },
  { path: '/two-factor', as: 'nobody', status: 200 },
  { path: '/forgot-password', as: 'nobody', status: 200 },
  { path: '/reset-password?token=stand-in', as: 'nobody', status: 200 },
  { path: '/reset-password?error=INVALID_TOKEN', as: 'nobody', status: 200 },
  { path: '/account', as: 'person', status: 200 },
  { path: '/pools', as: 'newcomer', status: 200 },
  { path: '/pools', as: 'person', status: 200 },
  { path: '/pools/new', as: 'newcomer', status: 200 },
  { path: '/pools/new', as: 'person', status: 200 },
  { path: '/pools/join', as: 'nobody', status: 200 },
  { path: '/pools/join', as: 'person', status: 200 },
  { path: joinPath(office.inviteCode), as: 'nobody', status: 200 },
  { path: joinPath(office.inviteCode), as: 'newcomer', status: 200 },
  { path: joinPath(family.inviteCode), as: 'nobody', status: 200 },
  { path: joinPath('zzzzzzzz'), as: 'nobody', status: 404 },
  { path: poolPath(office.shortId), as: 'person', status: 200 },
  { path: poolPath(family.shortId), as: 'person', status: 200 },
  { path: poolPath(office.shortId, '/rules'), as: 'person', status: 200 },
  { path: poolPath(family.shortId, '/rules'), as: 'person', status: 200 },
  { path: settings, as: 'person', status: 200 },
  { path: scoring, as: 'person', status: 200 },
  { path: locks, as: 'person', status: 200 },
  { path: poolPath(office.shortId, '/members'), as: 'person', status: 200 },
  { path: poolPath(family.shortId, '/members'), as: 'person', status: 200 },
  { path: memberPath(office.shortId, ada.id), as: 'person', status: 200 },
  { path: memberPath(office.shortId, ben.id), as: 'person', status: 200 },
  { path: poolHome(office.shortId), as: 'person', status: 200 },
  { path: poolPath(office.shortId, '/matches?round=1'), as: 'person', status: 200 },
  { path: poolPath(office.shortId, '/matches?round=4'), as: 'person', status: 200 },
  { path: poolPath(office.shortId, '/matches?round=5'), as: 'person', status: 200 },
  { path: poolHome(family.shortId), as: 'person', status: 200 },
  { path: poolMatchPath(office.shortId, playedMatch.id), as: 'person', status: 200 },
  { path: poolMatchPath(office.shortId, startedMatch.id), as: 'person', status: 200 },
  { path: poolMatchPath(office.shortId, openMatch.id), as: 'person', status: 200 },
  { path: poolMatchPath(office.shortId, missingMatch.id), as: 'person', status: 200 },
  { path: poolPath(office.shortId, '/picks'), as: 'person', status: 200 },
  { path: poolPath(office.shortId, '/picks?round=3'), as: 'person', status: 200 },
  { path: poolPath(family.shortId, '/picks'), as: 'person', status: 200 },
  { path: bracketPath(office.shortId), as: 'person', status: 200 },
  { path: bracketPath(family.shortId), as: 'person', status: 404 },
  { path: poolPath(office.shortId, '/standings'), as: 'person', status: 200 },
  { path: poolPath(office.shortId, '/standings?view=round'), as: 'person', status: 200 },
  { path: poolPath(office.shortId, '/standings?view=game'), as: 'person', status: 200 },
  { path: poolPath(family.shortId, '/standings'), as: 'person', status: 200 },
  { path: pageOf(ada), as: 'person', status: 200 },
  { path: `${pageOf(ada)}?round=7`, as: 'person', status: 200 },
  { path: pageOf(ben), as: 'person', status: 200 },
  { path: `${pageOf(ben)}?round=1`, as: 'person', status: 200 },
  { path: pageOf(ada, family), as: 'person', status: 200 },
  { path: poolPath(office.shortId, '/history'), as: 'person', status: 200 },
  { path: poolPath(office.shortId), as: 'newcomer', status: 404 },
  { path: '/data', as: 'keeper', status: 200 },
  { path: '/data', as: 'person', status: 404 },
  { path: '/data/new', as: 'keeper', status: 200 },
  { path: `/data/${euro.id}`, as: 'keeper', status: 200 },
  { path: `/data/${league.id}`, as: 'keeper', status: 200 },
  { path: `/data/${euro.id}/edit`, as: 'keeper', status: 200 },
  { path: `/data/${euro.id}/teams/new`, as: 'keeper', status: 200 },
  { path: teamPath(euro.id, spain.id), as: 'keeper', status: 200 },
  { path: `${teamPath(euro.id, spain.id)}/edit`, as: 'keeper', status: 200 },
  { path: `${teamPath(euro.id, spain.id)}/players/new`, as: 'keeper', status: 200 },
  { path: `${teamPath(euro.id, spain.id)}/players/${simon.id}`, as: 'keeper', status: 200 },
  { path: `/data/${euro.id}/matches/new`, as: 'keeper', status: 200 },
  { path: roundPath(euro.id, finals.id), as: 'keeper', status: 200 },
  { path: matchPath(euro.id, final.id), as: 'keeper', status: 200 },
  { path: `${matchPath(euro.id, opener.id)}/edit`, as: 'keeper', status: 200 },
  { path: `${matchPath(euro.id, semiFinal.id)}/edit`, as: 'keeper', status: 200 },
  { path: '/no-such-page', as: 'nobody', status: 404 },
];

const locales = ['en', 'es'] as const;

function addressIn(locale: (typeof locales)[number], path: string): string {
  if (locale === 'en') {
    return path;
  }
  return path === '/' ? `/${locale}` : `/${locale}${path}`;
}
const schemes = ['light', 'dark'] as const;

const streams = new Set<ServerResponse>();
const savedPicks: string[] = [];
const savedInBracket: { readonly id: string; readonly body: object }[] = [];
const sessions = { refused: false };
const resetLink = { opens: '' };
const asked: { readonly path: string; readonly cookies: string }[] = [];
const live: { changedAt: number; afterThePools: () => void } = {
  changedAt: 0,
  afterThePools: () => undefined,
};
let seasons = [euro, league];
let pools = [office, family];

let api: Server;
let app: ChildProcess;
let output = '';
let base = '';
let browser: Browser;

function announce(channel: string, type: string, id: string): void {
  const change = { channel, changes: [{ type, id }] };
  for (const stream of streams) {
    stream.write(`event: change\ndata: ${JSON.stringify(change)}\n\n`);
  }
}

function closeStreams(): void {
  for (const stream of streams) {
    stream.end();
  }
}

function answer(response: ServerResponse, body: unknown, status = 200): void {
  response.writeHead(status, { 'content-type': 'application/json' });
  response.end(JSON.stringify(body));
}

async function signIn(request: IncomingMessage, response: ServerResponse): Promise<void> {
  const { email, callbackURL: url } = (await json(request)) as Record<string, string>;
  if (email === withSecondStep) {
    answer(response, { twoFactorRedirect: true, twoFactorMethods: ['totp'] });
    return;
  }
  response.setHeader('set-cookie', signedInNow);
  answer(response, { redirect: url !== undefined, url, token: 'stand-in', user: session.user });
}

async function sendResetLink(request: IncomingMessage, response: ServerResponse): Promise<void> {
  const { redirectTo } = (await json(request)) as { readonly redirectTo: string };
  resetLink.opens = redirectTo;
  answer(response, { status: true, message: 'The same for every address' });
}

async function savePick(
  request: IncomingMessage,
  response: ServerResponse,
  matchId: string
): Promise<void> {
  const body = (await json(request)) as Score;
  savedPicks.push(JSON.stringify({ matchId, ...body }));
  const updatedAt = new Date(Date.parse(officeRound.asOf) + savedPicks.length).toISOString();
  answer(response, { matchId, home: body.home, away: body.away, updatedAt });
}

function withPick(bracket: ReadyBracket, id: string, pick: object): ReadyBracket {
  const { groups, rounds } = bracket.tree;
  const picked = <One extends { readonly id: string }>(one: One): One =>
    one.id === id ? { ...one, pick } : one;
  return {
    ...bracket,
    tree: {
      groups: groups.map(picked),
      rounds: rounds.map((round) => ({ ...round, matches: round.matches.map(picked) })),
    },
  };
}

async function saveInBracket(
  request: IncomingMessage,
  response: ServerResponse,
  kind: string,
  id: string
): Promise<void> {
  const body = (await json(request)) as object;
  savedInBracket.push({ id, body });
  const bracket = forMembers.get(bracketOfOffice) as ReadyBracket;
  const updatedAt = new Date(Date.parse(bracket.asOf) + savedInBracket.length).toISOString();
  forMembers.set(bracketOfOffice, withPick(bracket, id, { ...body, updatedAt }));
  answer(response, { [`${kind === 'group' ? kind : 'match'}Id`]: id, ...body, updatedAt });
}

async function saveRules(request: IncomingMessage, response: ServerResponse): Promise<void> {
  const rules = await json(request);
  forMembers.set(rulesOfOffice, rules);
  answer(response, rules);
}

async function saveSettings(request: IncomingMessage, response: ServerResponse): Promise<void> {
  const { note: text, ...others } = (await json(request)) as { readonly note?: string };
  const note = { text, by: ada.name, pinnedAt: officeRound.asOf };
  const changed = { ...office, ...others, ...(text === undefined ? {} : { note }) } as Pool;
  pools = [changed, family];
  answer(response, changed);
}

function standInApi(): Server {
  return createServer((request, response) => {
    const { pathname: path, searchParams } = new URL(request.url ?? '/', 'http://stand-in');
    const about = searchParams.get('memberId');
    const place = about === null ? path : `${path}?memberId=${about}`;
    const cookies = request.headers.cookie ?? '';
    asked.push({ path, cookies });
    const signedIn = cookies.includes(`${sessionCookie}=`);
    const newcomer = cookies.includes(`${sessionCookie}=newcomer`);
    const keeper = cookies.includes(`${sessionCookie}=keeper`);
    const [, kind, id] = path.match(partOfBracket) ?? [];
    if (path === '/api/auth/get-session') {
      answer(response, signedIn ? session : null, sessions.refused ? 500 : 200);
    } else if (path === '/api/auth/sign-in/email' && request.method === 'POST') {
      void signIn(request, response);
    } else if (path === '/api/auth/two-factor/verify-totp' && request.method === 'POST') {
      response.setHeader('set-cookie', signedInNow);
      answer(response, { token: 'stand-in', user: session.user });
    } else if (path === '/api/auth/request-password-reset' && request.method === 'POST') {
      void sendResetLink(request, response);
    } else if (path === '/api/auth/reset-password' && request.method === 'POST') {
      answer(response, { status: true });
    } else if (path === '/api/auth/sign-out' && request.method === 'POST') {
      response.setHeader('set-cookie', `${sessionCookie}=; Path=/; Max-Age=0; HttpOnly`);
      answer(response, { success: true });
    } else if (path === '/health') {
      answer(response, { status: 'ok' });
    } else if (path === '/api/v1/me' && signedIn) {
      answer(response, { ...session.user, keeper, missingResults: keeper ? 3 : 0 });
    } else if (path === '/api/v1/live' && signedIn) {
      response.writeHead(200, {
        'content-type': 'text/event-stream; charset=utf-8',
        'cache-control': 'no-cache, no-transform',
      });
      response.write(': ready\n\n');
      if (!cookies.includes('-who-stays')) {
        response.end();
        return;
      }
      streams.add(response);
      response.on('close', () => streams.delete(response));
      const drawnAt = searchParams.get('drawnAt');
      if (drawnAt !== null && Number(drawnAt) <= live.changedAt) {
        response.write('event: resync\ndata: {}\n\n');
      }
    } else if (path === '/api/v1/pools' && signedIn) {
      answer(response, { items: newcomer ? [] : pools });
      live.afterThePools();
    } else if (path === theOffice && request.method === 'PATCH' && signedIn) {
      void saveSettings(request, response);
    } else if (onePool.test(path) && signedIn) {
      const pool = newcomer ? undefined : pools.find(({ id }) => path.endsWith(id));
      answer(response, pool ?? { code: 'pool.not_found' }, pool === undefined ? 404 : 200);
    } else if (path === '/api/v1/invitations') {
      const invitation = invitations.get(searchParams.get('code') ?? '');
      answer(response, { items: invitation === undefined ? [] : [invitation] });
    } else if (path === '/api/v1/open-seasons' && signedIn) {
      answer(response, { items: newcomer ? [] : openSeasons });
    } else if (path === '/api/v1/rule-sets' && signedIn) {
      answer(response, { items: ruleSets });
    } else if (path.startsWith(picksOfOffice) && request.method === 'PUT' && signedIn) {
      void savePick(request, response, path.slice(picksOfOffice.length));
    } else if (kind !== undefined && id !== undefined && request.method === 'PUT' && signedIn) {
      void saveInBracket(request, response, kind, id);
    } else if (path === rulesOfOffice && request.method === 'PUT' && signedIn) {
      void saveRules(request, response);
    } else if (forMembers.has(path) && request.method === 'DELETE' && signedIn) {
      forMembers.delete(path);
      response.writeHead(204);
      response.end();
    } else if (forMembers.has(place) && signedIn && !newcomer) {
      answer(response, forMembers.get(place));
    } else if (path === '/api/v1/seasons' && keeper) {
      answer(response, { items: seasons.map(listed), nextCursor: 'older' });
    } else if (forKeepers.has(path) && keeper) {
      answer(response, forKeepers.get(path));
    } else {
      response.writeHead(404);
      response.end();
    }
  });
}

function listenOn(server: TcpServer, port: number, host: string): Promise<boolean> {
  return new Promise((resolve) => {
    server.once('error', () => resolve(false));
    server.listen(port, host, () => resolve(true));
  });
}

async function freePort(): Promise<number> {
  const found = await lookup('localhost', { all: true });
  const [first = 'localhost', ...others] = [...new Set(found.map((entry) => entry.address))];
  for (let tries = 0; tries < 100; tries += 1) {
    const probe = createTcpServer();
    await listenOn(probe, 0, first);
    const { port } = probe.address() as AddressInfo;
    const checks = others.map((host) => ({ host, server: createTcpServer() }));
    const free = await Promise.all(checks.map(({ host, server }) => listenOn(server, port, host)));
    await Promise.all(
      [probe, ...checks.map(({ server }) => server)].map(
        (server) => new Promise((resolve) => server.close(resolve))
      )
    );
    if (free.every(Boolean)) {
      return port;
    }
  }
  throw new Error('no port was free on every address of localhost');
}

async function ready(seconds: number): Promise<void> {
  const deadline = Date.now() + seconds * 1000;
  while (Date.now() < deadline) {
    const up = await fetch(`${base}/health`).then(
      (response) => response.ok,
      () => false
    );
    if (up) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`the web app did not get ready:\n${output}`);
}

beforeAll(async () => {
  if (!existsSync(join(folder, '.next', 'BUILD_ID'))) {
    throw new Error('run pnpm build first');
  }
  api = standInApi();
  await new Promise<void>((resolve) => api.listen(0, '127.0.0.1', resolve));
  const port = await freePort();
  base = `http://localhost:${port}`;
  app = spawn(process.execPath, [next, 'start', '-p', String(port), '-H', 'localhost'], {
    cwd: folder,
    env: {
      PATH: process.env.PATH,
      NODE_ENV: 'production',
      NEXT_TELEMETRY_DISABLED: '1',
      OTEL_SERVICE_NAME: 'gpool-web',
      LOG_LEVEL: 'warn',
      APP_URL: base,
      API_URL: `http://127.0.0.1:${(api.address() as AddressInfo).port}`,
      RUM_URL: '/rum',
      OTEL_RESOURCE_ATTRIBUTES: 'deployment.environment.name=test',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  app.stdout?.on('data', (chunk: Buffer) => {
    output += chunk.toString();
  });
  app.stderr?.on('data', (chunk: Buffer) => {
    output += chunk.toString();
  });
  await ready(30);
  browser = await chromium.launch();
});

afterAll(async () => {
  await browser?.close();
  app?.kill('SIGKILL');
  await new Promise((resolve) => api?.close(resolve));
});

async function watchedContext(options: BrowserContextOptions = {}): Promise<BrowserContext> {
  const context = await browser.newContext(options);
  await context.route(`${base}/rum`, (route) => route.fulfill({ status: 204 }));
  await context.addInitScript(() => {
    window.blockedByPolicy = [];
    document.addEventListener('securitypolicyviolation', (event) => {
      window.blockedByPolicy.push(`${event.violatedDirective} ${event.blockedURI}`);
    });
  });
  return context;
}

async function holdScripts(page: Page): Promise<() => void> {
  const arrival = Promise.withResolvers<void>();
  await page.route('**/_next/static/**/*.js', async (route) => {
    await arrival.promise;
    await route.continue();
  });
  return arrival.resolve;
}

async function holdStreams(page: Page): Promise<() => void> {
  const arrival = Promise.withResolvers<void>();
  await page.route(/\/api\/v1\/live(\?|$)/, async (route) => {
    await arrival.promise;
    await route.continue();
  });
  return arrival.resolve;
}

const cases = visits.flatMap((visit) =>
  locales.flatMap((locale) => schemes.map((scheme) => ({ ...visit, locale, scheme })))
);

describe('every page', () => {
  it.concurrent.for(cases)(
    '$path as $as in $locale and $scheme has no axe finding and breaks no rule of the policy',
    async ({ path, as, status, locale, scheme }, { expect }) => {
      const context = await watchedContext({ locale, colorScheme: scheme });
      if (as !== 'nobody') {
        await context.addCookies([{ name: sessionCookie, value: as, url: base }]);
      }
      const page = await context.newPage();
      const errors: string[] = [];
      const ownStatus = `the server responded with a status of ${status}`;
      page.on('console', (message) => {
        if (message.type() === 'error' && !(status !== 200 && message.text().includes(ownStatus))) {
          errors.push(message.text());
        }
      });
      page.on('pageerror', (error) => errors.push(error.message));

      try {
        const response = await page.goto(`${base}${addressIn(locale, path)}`, {
          waitUntil: 'networkidle',
        });

        expect(response?.status()).toBe(status);
        expect(page.url()).toBe(`${base}${addressIn(locale, path)}`);
        if (status === 200) {
          const { pathname } = new URL(path, base);
          expect(response?.headers().link).toContain(
            `<${base}${addressIn('es', pathname)}>; rel="alternate"; hreflang="es"`
          );
          expect(response?.headers().link).toContain(
            `<${base}${pathname}>; rel="alternate"; hreflang="x-default"`
          );
        }
        expect(response?.headers()['content-security-policy']).toMatch(
          /script-src 'self' 'nonce-[^']+' 'strict-dynamic'/
        );
        expect(await page.getAttribute('html', 'lang')).toBe(locale);
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(
          violations.map(
            (violation) =>
              `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`
          )
        ).toEqual([]);
        expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
        expect(errors).toEqual([]);
      } finally {
        await context.close();
      }
    }
  );
});

async function firstTitles(path: string, as: Visitor): Promise<string[]> {
  const response = await fetch(`${base}${path}`, {
    headers: as === 'nobody' ? {} : { cookie: `${sessionCookie}=${as}` },
  });
  const [head = ''] = (await response.text()).split('</head>');
  return [...head.matchAll(/<title>([^<]*)<\/title>/g)].map(([, title]) => title ?? '');
}

async function watchTitles(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.titles = [document.title];
    new MutationObserver(() => {
      if (document.title !== window.titles.at(-1)) {
        window.titles.push(document.title);
      }
    }).observe(document, { childList: true, subtree: true, characterData: true });
  });
}

describe('the title of a page', () => {
  it.each(locales)('stands once in the first HTML, and no two are alike, in %s', async (locale) => {
    const found = await Promise.all(
      visits.map(async ({ path, as, status }) => ({
        page: path.replace(/\?(token|error)=.*/, ''),
        status,
        titles: await firstTitles(addressIn(locale, path), as),
      }))
    );
    const name = textsIn(locale)('app.name');
    const says = ({ page, titles }: (typeof found)[number]) => `${page}: ${titles.join(' + ')}`;

    expect(
      found
        .filter(({ titles: [title = ''], titles }) => {
          return titles.length !== 1 || title === name || !title.includes(name);
        })
        .map(says)
    ).toEqual([]);
    const pages = found.filter(({ status }) => status === 200);
    expect(
      pages
        .filter(({ page, titles: [title] }) =>
          pages.some((other) => other.page !== page && other.titles[0] === title)
        )
        .map(says)
    ).toEqual([]);
  });

  it('follows each move by a link, and a screen reader hears it', async () => {
    const context = await watchedContext({ locale: 'en' });
    await context.addCookies([{ name: sessionCookie, value: 'person', url: base }]);
    const page = await context.newPage();
    const t = textsIn('en');
    const main = page.getByRole('main');
    const heard = page.locator('#__next-route-announcer__');
    const hears = async (...names: readonly string[]) => {
      await heard.getByText(tabTitle('en', ...names), { exact: true }).waitFor();
      expect(await page.title()).toBe(tabTitle('en', ...names));
    };
    try {
      await page.goto(`${base}/pools`, { waitUntil: 'networkidle' });
      expect(await heard.textContent()).toBe('');

      await main.getByRole('link', { name: office.name }).click();
      await hears(t('nav.matches'), office.name);

      const first = t('rounds.matchday', { number: 1 });
      await main.getByRole('link', { name: first }).click();
      await hears(t('nav.matches'), first, office.name);

      await page.getByRole('link', { name: t('nav.standings') }).click();
      await hears(t('nav.standings'), office.name);

      await main.getByRole('link', { name: ben.name }).click();
      await hears(ben.name, t('nav.standings'), office.name);
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });

  it('asks the API for nothing of a pool before somebody opens it', async () => {
    const context = await watchedContext({ locale: 'en' });
    await context.addCookies([{ name: sessionCookie, value: 'looks-ahead', url: base }]);
    const page = await context.newPage();
    const ofOnePool = () =>
      asked
        .filter(({ cookies }) => cookies.includes(`${sessionCookie}=looks-ahead`))
        .map(({ path }) => path)
        .filter((path) => path.startsWith('/api/v1/pools/'));
    try {
      await page.goto(`${base}/pools`, { waitUntil: 'networkidle' });
      expect(ofOnePool()).toEqual([]);

      await page.getByRole('main').getByRole('link', { name: office.name }).click();
      await page.waitForURL(`${base}${poolHome(office.shortId)}`);
      expect(ofOnePool()).not.toEqual([]);
    } finally {
      await context.close();
    }
  });
});

function tooWideOn(page: Page): Promise<(string | null)[]> {
  return page.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll('.ds-button')]
      .filter((element) => element.scrollWidth > element.clientWidth)
      .map((element) => (element === document.documentElement ? 'the page' : element.textContent))
  );
}

const visitorPages = visits
  .filter(({ as, status }) => as === 'nobody' && status === 200)
  .flatMap(({ path }) => locales.map((locale) => ({ path, locale })));

describe('the pages for a visitor', () => {
  it.concurrent.for(visitorPages)(
    'fit the narrowest phone: $path in $locale',
    async ({ path, locale }, { expect }) => {
      const context = await watchedContext({ locale, viewport: { width: 320, height: 640 } });
      const page = await context.newPage();
      try {
        await page.goto(`${base}${addressIn(locale, path)}`, { waitUntil: 'networkidle' });
        await page.evaluate(() => document.fonts.ready.then(() => undefined));

        expect(await tooWideOn(page)).toEqual([]);
      } finally {
        await context.close();
      }
    }
  );
});

describe('a page that could not load', () => {
  it.each([
    {
      path: '/sign-in',
      opens: poolHome(office.shortId),
      title: 'nav.matches',
      pool: [office.name],
    },
    { path: '/account', opens: '/account', title: 'account.title', pool: [] },
  ] as const)('says so at $path, and loads on a new try', async ({ path, opens, title, pool }) => {
    const context = await watchedContext({ locale: 'en' });
    await context.addCookies([{ name: sessionCookie, value: 'person', url: base }]);
    const page = await context.newPage();
    const t = textsIn('en');
    sessions.refused = true;
    try {
      const response = await page.goto(`${base}${path}`, { waitUntil: 'networkidle' });

      expect(response?.status()).toBe(500);
      await page.getByRole('heading', { level: 1, name: t('failure.title') }).waitFor();
      expect(await page.title()).toBe(tabTitle('en', t('failure.title')));
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((violation) => violation.id)).toEqual([]);

      sessions.refused = false;
      await page.getByRole('button', { name: t('failure.retry') }).click();

      await page.getByRole('heading', { level: 1, name: t(title) }).waitFor();
      expect(page.url()).toBe(`${base}${opens}`);
      expect(await page.title()).toBe(tabTitle('en', t(title), ...pool));
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      sessions.refused = false;
      await context.close();
    }
  });
});

function fieldsOf(form: Locator): Promise<(string | boolean)[]> {
  return form
    .locator('input:not([aria-hidden="true"]), textarea')
    .evaluateAll((fields: HTMLInputElement[]) =>
      fields.map(({ type, checked, value }) =>
        type === 'checkbox' || type === 'radio' ? checked : value
      )
    );
}

const early = {
  email: 'early@example.com',
  text: 'typed much too soon',
  shirt: '7',
  date: '2030-06-10T18:00',
} as const;

async function whatFits(field: Locator): Promise<string> {
  const type = await field.getAttribute('type');
  if (type === 'email') {
    return early.email;
  }
  if (type === 'datetime-local') {
    return early.date;
  }
  return (await field.getAttribute('inputmode')) === 'numeric' ? early.shirt : early.text;
}

async function fillIn(form: Locator): Promise<void> {
  const radio = form.page().getByRole('radio');
  for (const choice of await form.getByRole('group').filter({ has: radio }).all()) {
    await choice.getByRole('radio').last().check();
  }
  for (const box of await form.getByRole('checkbox').all()) {
    await box.check();
  }
  const typed = 'input:not([type="checkbox"], [type="radio"], [readonly], [aria-hidden="true"])';
  for (const field of await form.locator(`${typed}, textarea`).all()) {
    await field.fill(await whatFits(field));
  }
}

const earlyForms = [
  {
    path: '/sign-in?next=/pools/new',
    as: 'nobody',
    button: 'signIn.submit',
    asks: '/api/auth/sign-in/email',
    sends: { email: early.email, password: early.text },
    says: 'signIn.failed',
  },
  {
    path: '/sign-up?next=/pools/new',
    as: 'nobody',
    button: 'signUp.submit',
    asks: '/api/auth/sign-up/email',
    sends: { name: early.text, email: early.email, password: early.text },
    says: 'signUp.failed',
  },
  {
    path: '/two-factor?next=/pools/new',
    as: 'nobody',
    button: 'twoFactor.submit',
    asks: '/api/auth/two-factor/verify-backup-code',
    sends: { code: early.text, trustDevice: true },
    says: 'twoFactor.failed',
  },
  {
    path: '/forgot-password?next=/pools/new',
    as: 'nobody',
    button: 'forgotPassword.submit',
    asks: '/api/auth/request-password-reset',
    sends: { email: early.email },
    says: 'forgotPassword.failed',
  },
  {
    path: '/reset-password?token=stand-in&next=/pools/new',
    as: 'nobody',
    button: 'resetPassword.submit',
    asks: '/api/auth/reset-password',
    sends: { newPassword: early.text, token: 'stand-in' },
    says: 'resetPassword.failed',
  },
  {
    path: '/account',
    as: 'person',
    button: 'account.addPasskey',
    asks: '/api/auth/passkey/generate-register-options',
    sends: { name: early.text },
    says: 'account.passkeyFailed',
  },
  {
    path: '/account',
    as: 'person',
    button: 'account.turnOn',
    asks: '/api/auth/two-factor/enable',
    sends: { password: early.text },
    says: 'account.turnOnFailed',
  },
  {
    path: '/pools/new',
    as: 'person',
    button: 'poolForm.make',
    asks: '/api/v1/pools',
    sends: { name: early.text, seasonId: league.id, ruleSet: 'four_three_two' },
    says: 'poolForm.failed',
  },
  {
    path: settings,
    as: 'person',
    button: 'settings.save',
    asks: theOffice,
    sends: { name: early.text, note: early.text },
    says: 'settings.failed',
  },
  {
    path: locks,
    as: 'person',
    button: 'locks.save',
    asks: theOffice,
    sends: { picksLock: { at: 'date', date: '2030-06-10T23:00:00.000Z' } },
    says: 'locks.failed',
  },
  {
    path: joinPath(office.inviteCode),
    as: 'newcomer',
    button: 'invitation.ask',
    asks: '/api/v1/invitations/acceptances',
    sends: { code: office.inviteCode },
    says: 'invitation.failed',
  },
  {
    path: '/data/new',
    as: 'keeper',
    button: 'seasonForm.add',
    asks: '/api/v1/seasons',
    sends: {
      competitionNames: { en: early.text, es: early.text },
      name: early.text,
      format: { teams: 48, thirdPlace: true },
    },
    says: 'seasonForm.failed',
  },
  {
    path: `/data/${euro.id}/edit`,
    as: 'keeper',
    button: 'seasonForm.save',
    asks: `/api/v1/seasons/${euro.id}`,
    sends: { competitionNames: { en: early.text, es: early.text }, name: early.text },
    says: 'seasonForm.failed',
  },
  {
    path: `${teamPath(euro.id, spain.id)}/edit`,
    as: 'keeper',
    button: 'team.save',
    asks: `/api/v1/teams/${spain.id}`,
    sends: { names: { en: early.text, es: early.text } },
    says: 'team.failed',
  },
  {
    path: `${teamPath(euro.id, spain.id)}/players/${simon.id}`,
    as: 'keeper',
    button: 'player.save',
    asks: `/api/v1/players/${simon.id}`,
    sends: { name: early.text, position: simon.position, shirtNumber: Number(early.shirt) },
    says: 'player.failed',
  },
  {
    path: `/data/${euro.id}/matches/new`,
    as: 'keeper',
    button: 'pasteList.check',
    asks: `/api/v1/seasons/${euro.id}/read-matches`,
    sends: { text: early.text, timeZone: 'America/Bogota' },
    says: 'pasteList.failed',
  },
] as const;

const forgetfulForms = [
  { path: matchPath(euro.id, opener.id), as: 'keeper', button: 'result.save' },
  { path: `${matchPath(euro.id, opener.id)}/edit`, as: 'keeper', button: 'matchForm.save' },
  { path: scoring, as: 'person', button: 'scoring.save' },
] as const;

const earlyChoices = [
  {
    path: locks,
    as: 'person',
    choices: [spanish('locks.date')],
    opens: spanish('locks.dateLabel'),
    drops: null,
  },
  {
    path: '/pools/new',
    as: 'person',
    choices: [titleOf(league, 'es'), spanish('rules.fourThreeTwo')],
    opens: null,
    drops: spanish('rules.bracketToo'),
  },
  {
    path: '/data/new',
    as: 'keeper',
    choices: [spanish('seasonForm.teams48')],
    opens: null,
    drops: null,
  },
];

describe('a choice made before the scripts of its page have arrived', () => {
  it.each(earlyChoices)('stays once they run, at $path', async (choice) => {
    const { path, as, choices, opens, drops } = choice;
    const context = await watchedContext({ locale: 'es' });
    await context.addCookies([{ name: sessionCookie, value: as, url: base }]);
    const page = await context.newPage();
    const letScriptsIn = await holdScripts(page);
    try {
      await page.goto(`${base}/es${path}`, { waitUntil: 'commit' });
      for (const name of choices) {
        await page.getByRole('radio', { name }).check();
      }
      if (opens !== null) {
        await page.getByLabel(opens).waitFor();
      }
      if (drops !== null) {
        await page.getByText(drops).waitFor();
      }

      letScriptsIn();
      await page.waitForLoadState('networkidle');

      for (const name of choices) {
        expect(await page.getByRole('radio', { name }).isChecked(), name).toBe(true);
      }
      if (drops !== null) {
        expect(await page.getByText(drops).count(), drops).toBe(0);
      }
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      letScriptsIn();
      await context.close();
    }
  });
});

describe('a form sent before the scripts of its page have arrived', () => {
  it.each(
    earlyForms.flatMap((form) =>
      (form.as === 'nobody' ? locales : (['es'] as const)).map((locale) => ({ ...form, locale }))
    )
  )(
    'waits for them, goes once with what was typed, and keeps it, at $path in $locale with $button',
    async ({ path, as, button, asks, sends, says, locale }) => {
      const context = await watchedContext({ locale, timezoneId: 'America/Bogota' });
      if (as !== 'nobody') {
        await context.addCookies([{ name: sessionCookie, value: as, url: base }]);
      }
      const page = await context.newPage();
      const letScriptsIn = await holdScripts(page);
      const sent: unknown[] = [];
      await page.route(
        ({ pathname }) => pathname === asks,
        async (route) => {
          const request = route.request();
          const { searchParams } = new URL(request.url());
          sent.push(request.postDataJSON() ?? Object.fromEntries(searchParams));
          await route.fulfill({ status: 500, json: {} });
        }
      );
      const t = textsIn(locale);
      const address = `${base}${addressIn(locale, path)}`;
      try {
        await page.goto(address, { waitUntil: 'commit' });
        const send = page.getByRole('button', {
          name: t(button, { pool: office.name }),
          exact: true,
        });
        await send.waitFor();
        const form = page.locator('form').filter({ has: send });
        await fillIn(form);
        const typed = await fieldsOf(form);
        await send.click();
        await send.click();
        expect(page.url()).toBe(address);
        expect(sent).toEqual([]);

        letScriptsIn();
        await page.getByRole('alert').getByText(t(says)).waitFor({ timeout: 10_000 });

        expect(sent).toEqual([expect.objectContaining(sends)]);
        expect(await fieldsOf(form)).toEqual(typed);
        expect(page.url()).toBe(address);
        expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
      } finally {
        await context.close();
      }
    }
  );

  it.each(forgetfulForms)(
    'saves nothing where numbers or a kick-off are entered, and shows its page again, at $path',
    async ({ path, as, button }) => {
      const context = await watchedContext({ locale: 'en', timezoneId: 'America/Bogota' });
      await context.addCookies([{ name: sessionCookie, value: as, url: base }]);
      const page = await context.newPage();
      const letScriptsIn = await holdScripts(page);
      const saved: string[] = [];
      page.on('request', (request) => {
        if (request.method() !== 'GET' && request.url().startsWith(`${base}/api/`)) {
          saved.push(`${request.method()} ${request.url()}`);
        }
      });
      const address = `${base}${path}`;
      const t = textsIn('en');
      const save = page.getByRole('button', { name: t(button), exact: true });
      try {
        await page.goto(address, { waitUntil: 'commit' });
        await save.waitFor();
        const again = page.waitForResponse(
          (answered) => answered.url() === address && answered.request().method() === 'POST'
        );
        await save.click();

        expect((await again).status()).toBe(200);
        letScriptsIn();
        await page.waitForLoadState('networkidle');
        await save.waitFor();
        expect(page.url()).toBe(address);
        expect(saved).toEqual([]);
        expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
      } finally {
        letScriptsIn();
        await context.close();
      }
    }
  );
});

describe('the policy', () => {
  it('refuses a script that carries no nonce, and reports it', async () => {
    const context = await watchedContext();
    const page = await context.newPage();
    await page.route(`${base}/`, async (route) => {
      const response = await route.fetch();
      const body = (await response.text()).replace(
        '</head>',
        '<script>window.ranWithoutNonce = true;</script></head>'
      );
      await route.fulfill({ response, body });
    });
    try {
      await page.goto(`${base}/`, { waitUntil: 'networkidle' });

      expect(await page.evaluate(() => window.ranWithoutNonce)).toBeUndefined();
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual(['script-src-elem inline']);
    } finally {
      await context.close();
    }
  });
});

describe('the logo', () => {
  it('shows in the top bar, is named in the head, and every file of it is served', async () => {
    const context = await watchedContext({ locale: 'en', colorScheme: 'light' });
    const page = await context.newPage();
    try {
      await page.goto(`${base}/`, { waitUntil: 'networkidle' });

      const t = textsIn('en');
      const logo = page.getByRole('link', { name: t('app.home') }).locator('img');
      expect(
        await logo.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)
      ).toBe(true);
      expect(await logo.getAttribute('alt')).toBe('');
      const head = await page.evaluate(() => ({
        icons: [...document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]')].map(
          (link) => ({
            rel: link.getAttribute('rel'),
            type: link.getAttribute('type'),
            sizes: link.getAttribute('sizes'),
            href: link.getAttribute('href') ?? '',
          })
        ),
        picture: document.querySelector('meta[property="og:image"]')?.getAttribute('content') ?? '',
      }));
      expect(head.icons.map(({ rel, type, sizes }) => `${rel} ${type} ${sizes}`)).toEqual([
        'icon image/x-icon 48x48',
        'icon image/svg+xml any',
        'apple-touch-icon image/png 180x180',
      ]);
      expect(head.picture.startsWith(`${base}/opengraph-image.png?`)).toBe(true);
      const files = [
        ...head.icons.map(({ href, type }) => [href, type ?? ''] as const),
        [head.picture, 'image/png'] as const,
        ['/logo/email.png', 'image/png'] as const,
      ];
      for (const [href, type] of files) {
        const response = await fetch(new URL(href, base));
        expect(`${href} ${response.status} ${response.headers.get('content-type')}`).toBe(
          `${href} 200 ${type}`
        );
      }
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });
});

const invite = joinPath(office.inviteCode);
const arrivals = [
  { search: '', opens: poolHome(office.shortId) },
  { search: `?next=${invite}`, opens: invite },
  { search: '?next=/\\evil.example', opens: poolHome(office.shortId) },
  { search: '?next=/account&next=/pools', opens: poolHome(office.shortId) },
].flatMap((arrival) => locales.map((locale) => ({ ...arrival, locale })));

async function sendSignIn(page: Page, locale: (typeof locales)[number], email: string) {
  const t = textsIn(locale);
  await page.getByRole('textbox', { name: t('signIn.email') }).fill(email);
  await page.getByLabel(t('signIn.password')).fill('correct horse battery staple');
  await page.getByRole('button', { name: t('signIn.submit'), exact: true }).click();
}

describe('signing in', () => {
  it.each(arrivals)(
    'at /sign-in$search in $locale opens $opens',
    async ({ search, opens, locale }) => {
      const context = await watchedContext({ locale });
      const page = await context.newPage();
      try {
        const address = `${base}${addressIn(locale, '/sign-in')}${search}`;
        const response = await page.goto(address, { waitUntil: 'networkidle' });
        expect(response?.status()).toBe(200);

        await sendSignIn(page, locale, session.user.email);

        await page.waitForURL(`${base}${addressIn(locale, opens)}`, { timeout: 10_000 });
        expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
      } finally {
        await context.close();
      }
    }
  );

  it.each(locales)('keeps a press made before the scripts arrive, in %s', async (locale) => {
    const context = await watchedContext({ locale });
    const page = await context.newPage();
    const letScriptsIn = await holdScripts(page);
    try {
      await page.goto(`${base}${addressIn(locale, '/sign-in')}?next=/pools/new`, {
        waitUntil: 'commit',
      });
      await sendSignIn(page, locale, session.user.email);
      letScriptsIn();

      await page.waitForURL(`${base}${addressIn(locale, '/pools/new')}`, { timeout: 10_000 });
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });

  it.each(locales)('keeps the page through the second step in %s', async (locale) => {
    const context = await watchedContext({ locale });
    const page = await context.newPage();
    const search = `?next=${encodeURIComponent(invite)}`;
    try {
      await page.goto(`${base}${addressIn(locale, '/sign-in')}${search}`, {
        waitUntil: 'networkidle',
      });

      await sendSignIn(page, locale, withSecondStep);
      await page.waitForURL(`${base}${addressIn(locale, '/two-factor')}${search}`);
      const t = textsIn(locale);
      await page.getByRole('textbox', { name: t('twoFactor.code') }).fill('123456');
      await page.getByRole('button', { name: t('twoFactor.submit') }).click();

      await page.waitForURL(`${base}${addressIn(locale, invite)}`);
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });
});

describe('a forgotten password', () => {
  it.each(locales)('is replaced through the link, on the way to a page, in %s', async (locale) => {
    const context = await watchedContext({ locale });
    const page = await context.newPage();
    const t = textsIn(locale);
    const search = `?next=${encodeURIComponent(invite)}`;
    try {
      await page.goto(`${base}${addressIn(locale, '/sign-in')}${search}`, {
        waitUntil: 'networkidle',
      });

      await page.getByRole('link', { name: t('signIn.forgot') }).click();
      await page.waitForURL(`${base}${addressIn(locale, '/forgot-password')}${search}`);
      await page.getByRole('textbox', { name: t('forgotPassword.email') }).fill(session.user.email);
      await page.getByRole('button', { name: t('forgotPassword.submit') }).click();
      await page.getByText(t('forgotPassword.sent')).waitFor();
      expect(resetLink.opens).toBe(`${addressIn(locale, '/reset-password')}${search}`);

      await page.goto(`${base}${resetLink.opens}&token=stand-in`, { waitUntil: 'networkidle' });
      await page.getByLabel(t('resetPassword.password')).fill('a brand new passphrase');
      await page.getByRole('button', { name: t('resetPassword.submit') }).click();
      await page.getByText(t('resetPassword.changed')).waitFor();
      await page.getByRole('link', { name: t('resetPassword.signIn') }).click();
      await page.waitForURL(`${base}${addressIn(locale, '/sign-in')}${search}`);

      await sendSignIn(page, locale, session.user.email);
      await page.waitForURL(`${base}${addressIn(locale, invite)}`);
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });
});

describe('the main navigation', () => {
  it('sits at the bottom of a phone, marks the current place and follows the person', async () => {
    const context = await watchedContext({
      locale: 'en',
      colorScheme: 'dark',
      viewport: { width: 390, height: 844 },
    });
    await context.addCookies([{ name: sessionCookie, value: 'stand-in', url: base }]);
    const page = await context.newPage();
    try {
      await page.goto(`${base}${poolHome(office.shortId)}`, { waitUntil: 'networkidle' });

      const t = textsIn('en');
      const nav = page.getByRole('navigation', { name: t('nav.label') });
      const box = await nav.boundingBox();
      expect(Math.round((box?.y ?? 0) + (box?.height ?? 0))).toBe(844);
      expect(
        await nav.getByRole('link', { name: t('nav.matches') }).getAttribute('aria-current')
      ).toBe('page');
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => document.activeElement?.textContent)).toBe(
        t('app.skipToContent')
      );
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((violation) => violation.id)).toEqual([]);

      await nav.getByRole('link', { name: t('nav.pool') }).click();
      await page.waitForURL(`${base}${poolPath(office.shortId)}`);
      await page.waitForFunction(
        (name) =>
          document.querySelector('[aria-current="page"] .ds-app-nav__label')?.textContent === name,
        t('nav.pool')
      );
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });
});

describe('the pool switcher', () => {
  it('moves a phone to another pool, which the start page opens from then on, under the policy', async () => {
    const context = await watchedContext({
      locale: 'es',
      colorScheme: 'light',
      viewport: { width: 390, height: 844 },
    });
    await context.addCookies([{ name: sessionCookie, value: 'person', url: base }]);
    const page = await context.newPage();
    try {
      await page.goto(`${base}/es`, { waitUntil: 'networkidle' });
      expect(page.url()).toBe(`${base}/es${poolHome(office.shortId)}`);

      const t = textsIn('es');
      await page.getByRole('button', { name: `${t('pools.switch')}: ${office.name}` }).click();
      const sheet = page.getByRole('dialog', { name: t('pools.title') });
      await sheet.waitFor();
      await page.waitForFunction(() => document.getAnimations().length === 0);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(
        violations.map(
          (violation) =>
            `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`
        )
      ).toEqual([]);

      await sheet.getByRole('link', { name: family.name }).click();
      await page.getByRole('button', { name: `${t('pools.switch')}: ${family.name}` }).waitFor();
      expect(page.url()).toBe(`${base}/es${poolHome(family.shortId)}`);
      await expect
        .poll(async () => (await context.cookies()).find((c) => c.name === 'gpool.last-pool'))
        .toMatchObject({ value: family.shortId, sameSite: 'Lax' });

      await page.goto(`${base}/es`, { waitUntil: 'networkidle' });
      expect(page.url()).toBe(`${base}/es${poolHome(family.shortId)}`);
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });

  it('leaves the top bar on one line, whatever the name of the pool and the width of the phone', async () => {
    pools = [{ ...office, name: 'La porra de la oficina de la tercera planta' }];
    const context = await watchedContext({ locale: 'es' });
    await context.addCookies([{ name: sessionCookie, value: 'person', url: base }]);
    const page = await context.newPage();
    try {
      for (const width of [320, 390, 600, 1280]) {
        await page.setViewportSize({ width, height: 844 });
        await page.goto(`${base}/es${poolPath(office.shortId)}`, { waitUntil: 'networkidle' });

        const middles = await page.locator('.ds-top-bar :is(a, button)').evaluateAll((controls) =>
          controls
            .map((control) => control.getBoundingClientRect())
            .filter((box) => box.width > 0)
            .map((box) => Math.round(box.y + box.height / 2))
        );
        expect(middles).toHaveLength(4);
        expect(new Set(middles).size).toBe(1);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
        ).toBe(true);
      }
    } finally {
      pools = [office, family];
      await context.close();
    }
  });
});

describe('an invite link', () => {
  it('names its pool in the picture that a chat shows of it, and stays out of search engines', async () => {
    const context = await watchedContext({ locale: 'es' });
    const page = await context.newPage();
    try {
      await page.goto(`${base}/es${joinPath(office.inviteCode)}`, { waitUntil: 'networkidle' });

      const content = (selector: string) => page.locator(selector).getAttribute('content');
      const title = textsIn('es')('invitation.pageTitle', { pool: office.name });
      expect(await page.title()).toBe(title);
      expect(await content('meta[property="og:title"]')).toBe(title);
      expect(await content('meta[property="og:description"]')).toBe('Eurocopa 2028 · 8 miembros');
      expect(await content('meta[property="og:image"]')).toContain(`${base}/opengraph-image.png?`);
      expect(await content('meta[name="robots"]')).toBe('noindex');
    } finally {
      await context.close();
    }
  });

  it('opens from a code typed on a phone, in any way that a person writes it', async () => {
    const context = await watchedContext({ locale: 'en', viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    try {
      await page.goto(`${base}/join`, { waitUntil: 'networkidle' });
      expect(page.url()).toBe(`${base}/pools/join`);

      const t = textsIn('en');
      await page.getByRole('textbox', { name: t('join.code') }).fill(' h3km 7qpa ');
      await page.getByRole('button', { name: t('join.go') }).click();

      await page.waitForURL(`${base}/join?code=H3KM-7QPA`);
      await page.getByRole('heading', { level: 2, name: office.name }).waitFor();
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });

  it('opens from a code that is typed and sent before the scripts of the page have arrived', async () => {
    const context = await watchedContext({ locale: 'en' });
    const page = await context.newPage();
    const letScriptsIn = await holdScripts(page);
    const t = textsIn('en');
    try {
      await page.goto(`${base}/pools/join`, { waitUntil: 'commit' });
      await page.getByRole('textbox', { name: t('join.code') }).fill(' h3km 7qpa ');
      await page.getByRole('button', { name: t('join.go') }).click();
      expect(page.url()).toBe(`${base}/pools/join`);

      letScriptsIn();

      await page.waitForURL(`${base}/join?code=H3KM-7QPA`);
      await page.getByRole('heading', { level: 2, name: office.name }).waitFor();
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      letScriptsIn();
      await context.close();
    }
  });

  it.each(['?code=h3km%207qpa', '?code=H3KM7QPA', '?from=chat&code=h3km-7qpa'])(
    'opens at /join%s too',
    async (query) => {
      const answered = await fetch(`${base}/join${query}`);

      expect(answered.status).toBe(200);
      expect(await answered.text()).toContain(office.name);
    }
  );

  it.each(['100%25', '%E0%A4%A', 'h3km-7qpa&code=h3km-7qpa', 'x'.repeat(300)])(
    'is not found at /join?code=%s, which is no fault either',
    async (code) => {
      const answered = await fetch(`${base}/join?code=${code}`);

      expect(answered.status).toBe(404);
      expect(await answered.text()).toContain(asHtml(textsIn('en')('invitation.goneTitle')));
    }
  );

  it.each(['nobody', 'person'])(
    'fits the narrowest phone whatever the name of the pool, for %s',
    async (who) => {
      const name = 'W'.repeat(50);
      invitations.set(office.inviteCode, { ...toOffice, name });
      const context = await watchedContext({ locale: 'es', viewport: { width: 320, height: 640 } });
      if (who !== 'nobody') {
        await context.addCookies([{ name: sessionCookie, value: who, url: base }]);
      }
      const page = await context.newPage();
      try {
        await page.goto(`${base}/es${joinPath(office.inviteCode)}`, { waitUntil: 'networkidle' });
        await page.getByRole('heading', { level: 2, name }).waitFor();
        await page.evaluate(() => document.fonts.ready.then(() => undefined));

        expect(await tooWideOn(page)).toEqual([]);
      } finally {
        invitations.set(office.inviteCode, toOffice);
        await context.close();
      }
    }
  );

  it('is copied from the page of the members, with a notice, under the policy', async () => {
    const context = await watchedContext({
      locale: 'es',
      colorScheme: 'dark',
      viewport: { width: 390, height: 844 },
    });
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
    await context.addCookies([{ name: sessionCookie, value: 'person', url: base }]);
    const page = await context.newPage();
    try {
      await page.goto(`${base}/es${poolPath(office.shortId, '/members')}`, {
        waitUntil: 'networkidle',
      });

      const t = textsIn('es');
      await page.getByRole('button', { name: t('members.copy') }).click();
      await page.getByText(t('members.copied')).waitFor();
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
        `${base}/es/join?code=H3KM-7QPA`
      );
      await page.waitForFunction(() => document.getAnimations().length === 0);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(
        violations.map(
          (violation) =>
            `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`
        )
      ).toEqual([]);
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });

  it.each([320, 390, 768, 1280])(
    'leaves no page wider than a screen of %i pixels',
    async (width) => {
      const context = await watchedContext({ locale: 'es', viewport: { width, height: 844 } });
      await context.addCookies([{ name: sessionCookie, value: 'person', url: base }]);
      const page = await context.newPage();
      try {
        for (const path of [
          poolPath(office.shortId),
          poolPath(office.shortId, '/members'),
          memberPath(office.shortId, ben.id),
          poolPath(family.shortId, '/rules'),
          settings,
          scoring,
          poolHome(office.shortId),
          poolPath(office.shortId, '/matches?round=1'),
          poolMatchPath(office.shortId, playedMatch.id),
          poolMatchPath(office.shortId, openMatch.id),
          poolPath(office.shortId, '/picks'),
          bracketPath(office.shortId),
          bracketPath(office.shortId, 2),
          bracketPath(office.shortId, 5),
          poolPath(office.shortId, '/standings'),
          poolPath(office.shortId, '/standings?view=round'),
          pageOf(ben),
          '/pools/new',
          '/account',
          joinPath(office.inviteCode),
        ]) {
          await page.goto(`${base}/es${path}`, { waitUntil: 'load' });
          const [content, screen] = await page.evaluate(() => [
            document.documentElement.scrollWidth,
            window.innerWidth,
          ]);
          expect(`${path} ${content}`).toBe(`${path} ${screen}`);
        }
      } finally {
        await context.close();
      }
    }
  );
});

describe('the members', () => {
  it('are the only ones who see a pool, and anyone else reads why they may not', async () => {
    const context = await watchedContext({ locale: 'es' });
    await context.addCookies([{ name: sessionCookie, value: 'newcomer', url: base }]);
    const page = await context.newPage();
    const t = textsIn('es');
    try {
      const places = ['', '/matches', '/picks', '/standings', '/rules', '/members', '/history'];
      const single = [`/matches/${playedMatch.id}`, standingPage(ben.id).at, '/picks/bracket'];
      const forAdmins = ['/manage/settings', '/manage/scoring'];
      for (const place of [...places, ...single, ...forAdmins]) {
        const address = `${base}/es${poolPath(office.shortId, place)}`;
        const response = await page.goto(address, { waitUntil: 'networkidle' });

        expect(response?.status()).toBe(404);
        await page.getByRole('main').getByText(t('pools.notYours')).waitFor();
        expect(await page.content()).not.toContain(office.name);
      }

      await page
        .getByRole('main')
        .getByRole('link', { name: t('pools.toYours') })
        .click();
      await page.waitForURL(`${base}/es/pools`, { timeout: 10_000 });
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });

  it('are removed on a phone only after a yes, under the policy', async () => {
    const context = await watchedContext({
      locale: 'es',
      colorScheme: 'dark',
      viewport: { width: 390, height: 844 },
    });
    await context.addCookies([{ name: sessionCookie, value: 'person', url: base }]);
    const page = await context.newPage();
    try {
      const members = `${base}/es${poolPath(office.shortId, '/members')}`;
      await page.goto(members, { waitUntil: 'networkidle' });

      const t = textsIn('es');
      const { name } = ben;
      await page.getByRole('link', { name }).click();
      await page.getByRole('button', { name: t('member.remove') }).click();
      const question = page.getByRole('alert').getByText(t('member.removeQuestion', { name }));
      await question.waitFor();
      await page.waitForFunction(() => document.getAnimations().length === 0);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(
        violations.map(
          (violation) =>
            `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`
        )
      ).toEqual([]);

      await page.getByRole('button', { name: t('member.removeConfirm'), exact: true }).click();
      await page.getByText(t('member.gone', { name })).waitFor();
      await page.waitForURL(members);
      expect(forMembers.has(`${membersOfOffice}/${ben.id}`)).toBe(false);

      await page.goto(`${base}/es${memberPath(office.shortId, ben.id)}`);
      expect(page.url()).toBe(members);
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      forMembers.set(`${membersOfOffice}/${ben.id}`, ben);
      await context.close();
    }
  });

  it('find the way out of a pool on their account, below the bar at the top of a phone', async () => {
    const context = await watchedContext({
      locale: 'en',
      colorScheme: 'light',
      viewport: { width: 390, height: 844 },
    });
    await context.addCookies([{ name: sessionCookie, value: 'person', url: base }]);
    const page = await context.newPage();
    try {
      await page.goto(`${base}${poolPath(office.shortId, '/members')}`, {
        waitUntil: 'networkidle',
      });

      const t = textsIn('en');
      await page.getByRole('link', { name: t('members.toAccount') }).click();
      await page.waitForURL(`${base}/account#pools`);
      const heading = page.getByRole('heading', { level: 2, name: t('pools.title') });
      await heading.waitFor();
      await expect
        .poll(async () => {
          const bar = await page.locator('.ds-top-bar').boundingBox();
          const title = await heading.boundingBox();
          return (title?.y ?? 0) - ((bar?.y ?? 0) + (bar?.height ?? 0));
        })
        .toBeGreaterThanOrEqual(0);
      expect((await heading.boundingBox())?.y).toBeLessThan(844);

      await page
        .getByRole('listitem')
        .filter({ hasText: office.name })
        .getByRole('button', { name: t('leaving.start') })
        .click();
      const question = t('leaving.passesOn', { pool: office.name, name: ben.name });
      await page.getByRole('alert').getByText(question).waitFor();
      await page.waitForFunction(() => document.getAnimations().length === 0);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(
        violations.map(
          (violation) =>
            `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`
        )
      ).toEqual([]);
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });
});

describe('the matches of a pool', () => {
  it('lead on a phone from a round to one match with the picks of everyone, under the policy', async () => {
    const context = await watchedContext({
      locale: 'es',
      colorScheme: 'dark',
      viewport: { width: 390, height: 844 },
    });
    await context.addCookies([{ name: sessionCookie, value: 'person', url: base }]);
    const page = await context.newPage();
    const t = textsIn('es');
    const roundOne = t('rounds.matchday', { number: 1 });
    const inRound = page.getByText(t('matches.gained', { points: 15 }));
    const tiles = page.locator('.ds-tiles');
    try {
      await page.goto(`${base}/es${poolHome(office.shortId)}`, { waitUntil: 'networkidle' });
      await page.getByRole('link', { name: roundOne }).click();
      await page.waitForURL(`${base}/es${poolPath(office.shortId, '/matches?round=1')}`);
      await inRound.waitFor();
      expect(await tiles.isVisible()).toBe(false);

      await page.setViewportSize({ width: 768, height: 1024 });
      await tiles.getByText('+15').waitFor();
      expect(await inRound.isVisible()).toBe(false);
      await page.setViewportSize({ width: 390, height: 844 });

      const { es: home } = spain.names;
      const { es: away } = portugal.names;
      await page
        .locator('.ds-card')
        .filter({ hasText: `${home} 2–1 ${away}` })
        .click();
      await page.waitForURL(`${base}/es${poolMatchPath(office.shortId, playedMatch.id)}`);
      await page.getByRole('heading', { level: 1, name: `${home} 2–1 ${away}` }).waitFor();
      await page.getByText(t('matches.wins', { team: home })).waitFor();
      expect(await page.getByRole('main').getByRole('listitem').last().innerText()).toContain(
        t('matches.noPick')
      );
      await page.waitForFunction(() => document.getAnimations().length === 0);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(
        violations.map(
          (violation) =>
            `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`
        )
      ).toEqual([]);

      await page.getByRole('link', { name: roundOne }).click();
      await inRound.waitFor();
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });

  it('show the picks of everyone in an open window as soon as they lock', async () => {
    const { asOf } = openMatch;
    const locksAt = new Date(Date.parse(asOf) + 1_000).toISOString();
    forMembers.set(answersFor(openMatch), { ...openMatch, locksAt });
    const context = await watchedContext({ locale: 'en', timezoneId: 'UTC' });
    await context.addCookies([{ name: sessionCookie, value: 'person', url: base }]);
    const page = await context.newPage();
    const t = textsIn('en');
    const hidden = page.getByText(
      t('matches.hiddenTitle', { near: 'today', day: '', time: '16:00' })
    );
    try {
      await page.goto(`${base}${poolMatchPath(office.shortId, openMatch.id)}`, {
        waitUntil: 'load',
      });
      await hidden.waitFor();
      expect(await page.content()).not.toContain(ben.name);

      const { picks } = startedMatch;
      forMembers.set(answersFor(openMatch), { ...openMatch, locksAt: asOf, open: false, picks });

      await page.getByText(ben.name).waitFor({ timeout: 10_000 });
      expect(await hidden.count()).toBe(0);
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      forMembers.set(answersFor(openMatch), openMatch);
      await context.close();
    }
  });
});

async function check(page: Page): Promise<void> {
  await page.waitForFunction(() => document.getAnimations().length === 0);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(
    violations.map(
      (violation) =>
        `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`
    )
  ).toEqual([]);
}

describe('the picks', () => {
  it('are saved with each press on a phone, and wait while there is no network, under the policy', async () => {
    const context = await watchedContext({
      locale: 'es',
      colorScheme: 'dark',
      viewport: { width: 390, height: 844 },
    });
    await context.addCookies([{ name: sessionCookie, value: 'person', url: base }]);
    const page = await context.newPage();
    const t = textsIn('es');
    const missing = (count: number) =>
      page.getByRole('main').getByText(t('picks.missing', { count }));
    const more = (team: string) =>
      page.getByRole('button', { name: t('result.moreGoals', { team }), exact: true });
    const said = (words: string) => page.getByRole('status').filter({ hasText: words });
    try {
      await page.goto(`${base}/es${poolPath(office.shortId, '/picks')}`, {
        waitUntil: 'networkidle',
      });
      await missing(3).waitFor();

      await more(hungary.names.es).click();
      await missing(2).waitFor();
      expect(await said(t('picks.saved')).count()).toBe(2);
      expect(savedPicks.map((pick) => JSON.parse(pick))).toEqual([
        {
          matchId: alsoTonight.id,
          homeTeamId: croatia.id,
          awayTeamId: hungary.id,
          home: 0,
          away: 0,
        },
      ]);
      await check(page);

      await context.setOffline(true);
      await more(hungary.names.es).click();
      await said(t('picks.unsaved')).waitFor();
      expect(savedPicks).toHaveLength(1);
      await check(page);

      await context.setOffline(false);
      await said(t('picks.unsaved')).waitFor({ state: 'detached' });
      await expect.poll(() => savedPicks.length).toBe(2);
      expect(JSON.parse(savedPicks[1] ?? '')).toMatchObject({ home: 0, away: 1 });
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      savedPicks.length = 0;
      await context.close();
    }
  });
});

describe('the bracket', () => {
  const t = textsIn('es');
  const stepAt = (step?: number) => `${base}/es${bracketPath(office.shortId, step)}`;

  afterEach(() => {
    savedInBracket.length = 0;
    forMembers.set(bracketOfOffice, halfBracket);
  });

  async function onPhone(as: string, visit: (page: Page) => Promise<void>): Promise<void> {
    const context = await watchedContext({
      locale: 'es',
      colorScheme: 'dark',
      timezoneId: 'UTC',
      viewport: { width: 390, height: 844 },
    });
    await context.addCookies([{ name: sessionCookie, value: as, url: base }]);
    const page = await context.newPage();
    try {
      await visit(page);
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      closeStreams();
      await context.close();
    }
  }

  it('is filled in on a phone one step after the other, and waits while there is no network, under the policy', async () => {
    await onPhone('person-who-stays', async (page) => {
      const heading = (name: string) => page.getByRole('heading', { level: 2, name });
      const denmark = page
        .getByRole('group', { name: 'Dinamarca – Croacia' })
        .getByRole('radio', { name: 'Dinamarca' });
      const portugalNext = page
        .getByRole('group', { name: 'Portugal – Dinamarca' })
        .getByRole('radio', { name: 'Portugal' });
      const unsaved = page.getByRole('status').filter({ hasText: t('picks.unsaved') });
      await listening(page, () =>
        page.goto(`${base}/es${poolPath(office.shortId, '/picks')}`, { waitUntil: 'load' })
      );
      await page.getByRole('link', { name: t('bracket.fillIn') }).click();
      await page.waitForURL(stepAt(2));
      await heading(t('rounds.roundOf16')).waitFor();
      await check(page);
      const pagesAsked: string[] = [];
      page.on('request', (request) => {
        const { pathname } = new URL(request.url());
        if (pathname.startsWith('/es/')) {
          pagesAsked.push(pathname);
        }
      });

      await denmark.check();
      const first = { id: matchId(38), body: { teamId: teamId('Denmark') } };
      await expect.poll(() => savedInBracket).toEqual([first]);
      await page.setViewportSize({ width: 390, height: 560 });
      await page
        .getByRole('link', { name: t('rounds.quarterFinals') })
        .last()
        .click();
      await page.waitForURL(stepAt(3));
      await heading(t('rounds.quarterFinals')).waitFor();
      const bar = await page.locator('.ds-app-shell__top').boundingBox();
      const steps = page.getByRole('navigation', { name: t('bracket.steps') });
      const below = ((await steps.boundingBox())?.y ?? 0) - (bar?.height ?? 0);
      expect(below).toBeGreaterThanOrEqual(0);
      expect(below).toBeLessThan(40);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goBack();
      await page.waitForURL(stepAt(2));
      await heading(t('rounds.roundOf16')).waitFor();
      expect(await denmark.isChecked()).toBe(true);
      await page.goForward();
      await page.waitForURL(stepAt(3));
      await heading(t('rounds.quarterFinals')).waitFor();
      expect(pagesAsked).toEqual([]);

      await page.context().setOffline(true);
      await portugalNext.check();
      await unsaved.waitFor();
      expect(savedInBracket).toHaveLength(1);
      await check(page);
      await page.context().setOffline(false);
      await unsaved.waitFor({ state: 'detached' });
      const second = { id: matchId(48), body: { teamId: teamId('Portugal') } };
      await expect.poll(() => savedInBracket).toEqual([first, second]);

      await listening(page, () => page.reload({ waitUntil: 'load' }));
      expect(page.url()).toBe(stepAt(3));
      expect(await portugalNext.isChecked()).toBe(true);
    });
  });

  it('keeps a team that is tapped before the scripts arrive, and its step when another window changes it', async () => {
    await onPhone('person-who-stays', async (page) => {
      const letScriptsIn = await holdScripts(page);
      await page.goto(stepAt(2), { waitUntil: 'commit' });
      const croatiaWins = page
        .getByRole('group', { name: 'Dinamarca – Croacia' })
        .getByRole('radio', { name: 'Croacia' });
      await croatiaWins.check();

      await listening(page, async () => letScriptsIn());

      const early = { id: matchId(38), body: { teamId: teamId('Croatia') } };
      await expect.poll(() => savedInBracket).toEqual([early]);
      expect(await croatiaWins.isChecked()).toBe(true);

      const now = forMembers.get(bracketOfOffice) as ReadyBracket;
      const elsewhere = { teamId: teamId('Italy'), updatedAt: now.asOf };
      forMembers.set(bracketOfOffice, withPick(now, matchId(37), elsewhere));
      announce(`person:${session.user.id}`, 'picks.updated', office.id);

      await page
        .getByRole('group', { name: 'España – Italia' })
        .getByRole('radio', { name: 'Italia', checked: true })
        .waitFor({ timeout: 10_000 });
      expect(await croatiaWins.isChecked()).toBe(true);
      expect(page.url()).toBe(stepAt(2));
    });
  });

  it('locks in an open window at the first kick-off, and is only read from then on', async () => {
    const at = { near: 'today', day: '', time: '16:00' };
    const locksAt = new Date(Date.parse(halfBracket.asOf) + 1_000).toISOString();
    forMembers.set(bracketOfOffice, { ...halfBracket, locksAt });
    await onPhone('person', async (page) => {
      const main = page.getByRole('main');
      await page.goto(stepAt(), { waitUntil: 'load' });
      await main.getByText(t('bracket.locks', at)).waitFor();
      expect(await main.getByRole('button').count()).toBeGreaterThan(20);

      forMembers.set(bracketOfOffice, { ...locked(halfBracket), asOf: locksAt, locksAt });

      await main.getByText(t('bracket.locked', at)).waitFor({ timeout: 10_000 });
      expect(await main.getByRole('button').count()).toBe(0);
      expect(await main.getByRole('checkbox').count()).toBe(0);
      await check(page);
      await main
        .getByRole('link', { name: t('rounds.roundOf16') })
        .last()
        .click();
      await page.waitForURL(stepAt(2));
      expect(await main.getByRole('radio').count()).toBe(0);
      await check(page);

      await page.setViewportSize({ width: 1280, height: 900 });
      await page.getByRole('heading', { name: t('bracket.yours') }).waitFor();
      await check(page);
    });
  });
});

describe('the standings', () => {
  it('are a list on a phone and a table on a wider screen, and turn to the latest round, under the policy', async () => {
    const context = await watchedContext({ locale: 'es', viewport: { width: 390, height: 844 } });
    await context.addCookies([{ name: sessionCookie, value: 'person', url: base }]);
    const page = await context.newPage();
    const t = textsIn('es');
    const [first, , third] = officeStandings.latestRound?.members ?? [];
    const table = page.getByRole('table', { name: t('standings.byPoints') });
    const list = page.getByRole('list', { name: t('standings.byPoints') });
    try {
      await page.goto(`${base}/es${poolPath(office.shortId, '/standings')}`, {
        waitUntil: 'networkidle',
      });
      await list.getByText(t('members.you', { name: ada.name })).waitFor();
      expect(await table.isVisible()).toBe(false);
      const climber = list.getByRole('listitem').filter({ hasText: ben.name });
      expect(await climber.innerText()).toContain(t('standings.up', { count: 1 }));

      await page.getByRole('link', { name: t('standings.thisRound') }).click();
      await page.waitForURL(`${base}/es${poolPath(office.shortId, '/standings?view=round')}`);
      await page
        .getByRole('heading', { level: 2, name: t('rounds.matchday', { number: 2 }) })
        .waitFor();
      expect(await list.getByRole('listitem').first().innerText()).toBe(
        `1\n${first?.name}\n+${first?.points}`
      );

      await page.setViewportSize({ width: 767, height: 1024 });
      expect(await list.isVisible()).toBe(true);
      expect(await table.isVisible()).toBe(false);

      await page.setViewportSize({ width: 768, height: 1024 });
      await table.getByRole('row', { name: `3 ${third?.name} 0 1 +5` }).waitFor();
      expect(await list.isVisible()).toBe(false);
      expect(
        await table.evaluate(
          (element) => element.scrollWidth - (element.parentElement?.clientWidth ?? 0)
        )
      ).toBeLessThanOrEqual(0);
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });
});

describe('the standings by game', () => {
  afterEach(() => {
    forMembers.set(standingsOfOffice, officeStandings);
  });

  it('say what each game gave, in a row on a phone and in columns on a wider screen, under the policy', async () => {
    forMembers.set(standingsOfOffice, knockoutStandings);
    const context = await watchedContext({
      locale: 'es',
      colorScheme: 'dark',
      viewport: { width: 320, height: 700 },
    });
    await context.addCookies([{ name: sessionCookie, value: 'person', url: base }]);
    const page = await context.newPage();
    const t = textsIn('es');
    const list = page.getByRole('list', { name: t('standings.byGame') });
    const table = page.getByRole('table', { name: t('standings.byGame') });
    try {
      await page.goto(`${base}/es${poolPath(office.shortId, '/standings')}`, {
        waitUntil: 'networkidle',
      });
      await page.getByRole('link', { name: t('standings.byGame') }).click();
      await page.waitForURL(`${base}/es${poolPath(office.shortId, '/standings?view=game')}`);

      const rows = await list.getByRole('listitem').allInnerTexts();
      expect(rows).toHaveLength(knockoutStandings.members.length);
      for (const [index, { points, matchScores, bracket }] of knockoutStandings.members.entries()) {
        const scores = `${t('rules.matchScores')}:\u00A0${matchScores.points}`;
        const inBracket = `${t('bracket.title')}:\u00A0${bracket?.points}`;
        expect(rows[index]).toContain(`${scores} · ${inBracket}`);
        expect(rows[index]).toMatch(new RegExp(`\\n${points}$`));
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
      await check(page);

      await page.setViewportSize({ width: 768, height: 1024 });
      const own = t('members.you', { name: ada.name });
      await table.getByRole('row', { name: `${own} 65 34 99` }).waitFor();
      expect(await list.isVisible()).toBe(false);
      await check(page);
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });
});

describe('the page of one person', () => {
  it('is reached from the standings on a phone, and hides each pick until its match starts, under the policy', async () => {
    const context = await watchedContext({
      locale: 'es',
      colorScheme: 'dark',
      timezoneId: 'UTC',
      viewport: { width: 390, height: 844 },
    });
    await context.addCookies([{ name: sessionCookie, value: 'person', url: base }]);
    const page = await context.newPage();
    const t = textsIn('es');
    const matches = page.getByRole('main').locator('.ds-list-row');
    try {
      await page.goto(`${base}/es${poolPath(office.shortId, '/standings')}`, {
        waitUntil: 'networkidle',
      });
      await page.getByRole('link', { name: ben.name }).click();
      await page.waitForURL(`${base}/es${pageOf(ben)}`);
      await page.getByRole('heading', { level: 1, name: ben.name }).waitFor();
      expect(await matches.first().innerText()).toContain(
        t('matches.picked', { home: 1, away: 0 })
      );
      expect(await matches.nth(1).innerText()).toContain(
        t('standings.hidden', { near: 'today', day: '', time: '19:00' })
      );
      await page.waitForFunction(() => document.getAnimations().length === 0);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(
        violations.map(
          (violation) =>
            `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`
        )
      ).toEqual([]);

      await page.getByRole('link', { name: t('rounds.matchday', { number: 1 }) }).click();
      await page.waitForURL(`${base}/es${pageOf(ben)}?round=1`);
      await page.getByText(t('matches.gained', { points: 10 })).waitFor();
      await matches.last().click();
      await page.waitForURL(`${base}/es${poolMatchPath(office.shortId, playedMatch.id)}`);

      await page.getByRole('main').getByRole('link', { name: ben.name }).click();
      await page.waitForURL(`${base}/es${pageOf(ben)}?round=1`);
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });
});

describe('the settings of a pool', () => {
  it('are changed on a phone by an admin, who reads what is missing and that the pool is full, under the policy', async () => {
    const context = await watchedContext({
      locale: 'es',
      colorScheme: 'dark',
      viewport: { width: 390, height: 844 },
    });
    await context.addCookies([{ name: sessionCookie, value: 'person', url: base }]);
    const page = await context.newPage();
    const t = textsIn('es');
    const name = page.getByRole('textbox', { name: t('poolForm.name') });
    const save = page.getByRole('button', { name: t('settings.save') });
    try {
      const pool = `${base}/es${poolPath(office.shortId)}`;
      await page.goto(pool, { waitUntil: 'networkidle' });
      await page.getByRole('link', { name: t('pool.editNote') }).click();
      await page.waitForURL(`${base}/es${settings}`);
      await name.fill('');
      await save.click();
      await page.getByText(t('fields.required')).waitFor();
      await check(page);

      const note = 'Esta noche, a las nueve.\nSuerte a todos.';
      await name.fill('Los del viernes');
      await page.getByRole('textbox', { name: t('settings.limit') }).fill('10');
      await page.getByRole('textbox', { name: t('settings.note') }).fill(note);
      await save.click();
      await page.waitForURL(pool);
      const main = page.getByRole('main');
      await main.getByText('Los del viernes').waitFor();
      expect(await main.getByText('Suerte a todos.').innerText()).toBe(note);

      await main.getByRole('link', { name: new RegExp(`^${t('nav.members')}`) }).click();
      await page.getByText(t('members.full')).waitFor();
      await check(page);
      await page.getByRole('link', { name: t('members.toLimit') }).click();
      await page.waitForURL(`${base}/es${settings}`);
      expect(await name.inputValue()).toBe('Los del viernes');
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      pools = [office, family];
      await context.close();
    }
  });
});

describe('what the picks earn', () => {
  it('follows a ready-made set that an admin chooses before the scripts arrive, and is saved on a phone, under the policy', async () => {
    const context = await watchedContext({
      locale: 'es',
      colorScheme: 'dark',
      viewport: { width: 390, height: 844 },
    });
    await context.addCookies([{ name: sessionCookie, value: 'person', url: base }]);
    const page = await context.newPage();
    const letScriptsIn = await holdScripts(page);
    const t = textsIn('es');
    const exactScore = page.getByRole('textbox', {
      name: t('scoring.pointsFor', { rule: t('rules.exactScore') }),
    });
    try {
      await page.goto(`${base}/es${scoring}`, { waitUntil: 'commit' });
      await page.getByText(t('rules.fourThreeTwo'), { exact: true }).click();
      expect(await exactScore.inputValue()).toBe('10');

      letScriptsIn();

      await expect.poll(() => exactScore.inputValue(), { timeout: 10_000 }).toBe('4');
      await page.waitForFunction(() => document.getAnimations().length === 0);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(
        violations.map(
          (violation) =>
            `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`
        )
      ).toEqual([]);

      await page.getByRole('button', { name: t('scoring.save') }).click();
      await page.waitForURL(`${base}/es${poolPath(office.shortId, '/rules')}`);
      await page.getByText(t('rules.goalDifference'), { exact: true }).waitFor();
      expect(forMembers.get(rulesOfOffice)).toEqual(fourThreeTwo);
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      letScriptsIn();
      forMembers.set(rulesOfOffice, classic);
      await context.close();
    }
  });
});

describe('the games of a pool', () => {
  afterEach(() => {
    forMembers.set(rulesOfOffice, classic);
  });

  it('leave the bracket out as soon as an admin switches it off, also before the scripts arrive', async () => {
    const context = await watchedContext({ locale: 'en', viewport: { width: 390, height: 844 } });
    await context.addCookies([{ name: sessionCookie, value: 'person', url: base }]);
    const page = await context.newPage();
    const letScriptsIn = await holdScripts(page);
    const t = textsIn('en');
    const bracket = page.getByRole('checkbox', { name: t('bracket.title') });
    const champion = page.getByRole('textbox', {
      name: t('scoring.pointsFor', { rule: t('bracket.champion') }),
    });
    try {
      await page.goto(`${base}${scoring}`, { waitUntil: 'commit' });
      await bracket.uncheck();
      expect(await champion.inputValue()).toBe('15');

      letScriptsIn();

      await champion.waitFor({ state: 'detached', timeout: 10_000 });
      expect(await bracket.isChecked()).toBe(false);
      await check(page);

      await bracket.check();
      await champion.fill('20');
      await bracket.uncheck();
      await page.getByRole('button', { name: t('scoring.save') }).click();
      await page.waitForURL(`${base}${poolPath(office.shortId, '/rules')}`);
      await page.getByText(t('rules.bestLine')).waitFor();
      expect(await page.getByRole('heading', { name: t('bracket.title') }).count()).toBe(0);
      expect(forMembers.get(rulesOfOffice)).toEqual({ matchScores: classic.matchScores });
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      letScriptsIn();
      await context.close();
    }
  });
});

describe('when the picks lock', () => {
  const allRounds = `${theOffice}/rounds`;
  const rounds = [officeRound, officeNextRound];

  function lockAt(moment: string, listed: readonly PoolRound[], date: string): void {
    pools = [{ ...office, picksLock: { at: 'date', date } }, family];
    forMembers.set(allRounds, { items: listed });
    for (const round of rounds) {
      forMembers.set(`${allRounds}/${round.id}`, lockingAt(round, moment));
    }
  }

  afterEach(() => {
    pools = [office, family];
    forMembers.set(allRounds, { items: officeRounds });
    for (const round of rounds) {
      forMembers.set(`${allRounds}/${round.id}`, round);
    }
  });

  async function openPhone(timezoneId: string): Promise<BrowserContext> {
    const context = await watchedContext({
      locale: 'es',
      colorScheme: 'dark',
      timezoneId,
      viewport: { width: 390, height: 844 },
    });
    await context.addCookies([{ name: sessionCookie, value: 'person', url: base }]);
    return context;
  }

  it('is chosen on a phone by an admin, who reads that the date is missing, under the policy', async () => {
    const context = await openPhone('Europe/Madrid');
    const page = await context.newPage();
    const t = textsIn('es');
    const date = page.getByLabel(t('locks.dateLabel'));
    const save = page.getByRole('button', { name: t('locks.save') });
    try {
      await page.goto(`${base}/es${poolPath(office.shortId)}`, { waitUntil: 'networkidle' });
      const row = page.getByRole('main').getByRole('link', {
        name: new RegExp(`^${t('locks.title')}`),
      });
      await row.click();
      await page.waitForURL(`${base}/es${locks}`);
      await save.waitFor();
      expect(await date.isVisible()).toBe(false);

      await page.getByText(t('locks.date')).click();
      await save.click();
      await page.getByText(t('fields.required')).waitFor();
      await check(page);

      await date.fill('2030-06-10T20:45');
      await save.click();
      await page.waitForURL(`${base}/es${poolPath(office.shortId, '/rules')}`);
      await page.getByText(t('locks.atDate', { moment: '10 jun 2030, 20:45' })).waitFor();
      expect(pools[0]?.picksLock).toEqual({ at: 'date', date: '2030-06-10T18:45:00.000Z' });
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });

  it('is named beside the picks of every round, and shows them all once it is over', async () => {
    const context = await openPhone('UTC');
    const page = await context.newPage();
    const t = textsIn('es');
    const main = page.getByRole('main');
    const at = { near: 'today', day: '', time: '18:00' };
    try {
      lockAt('2028-06-14T18:00:00.000Z', roundsDueTogether, '2099-06-14T18:00:00.000Z');
      await page.goto(`${base}/es${poolPath(office.shortId, '/picks')}`, {
        waitUntil: 'networkidle',
      });
      await main.getByText(t('locks.together', { ...at, count: 5 })).waitFor();
      await main.getByText(t('matches.firstLock', { ...at, which: 'one' })).waitFor();
      await check(page);

      lockAt('2028-06-14T15:00:00.000Z', lockedRounds, '2026-06-14T15:00:00.000Z');
      await page.reload({ waitUntil: 'networkidle' });
      await main.getByText(t('picks.lockedTitle')).waitFor();
      await check(page);

      await page.goto(`${base}/es${poolHome(office.shortId)}`, { waitUntil: 'networkidle' });
      expect(await main.getByText(t('picks.locked'), { exact: true }).count()).toBe(6);
      await check(page);
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });
});

describe('the account menu', () => {
  it('turns the page dark and keeps it, and signs out, under the policy', async () => {
    const context = await watchedContext({ locale: 'en', colorScheme: 'light' });
    await context.addCookies([{ name: sessionCookie, value: 'stand-in', url: base }]);
    const page = await context.newPage();
    try {
      await page.goto(`${base}/account`, { waitUntil: 'networkidle' });

      const t = textsIn('en');
      const label = t('accountMenu.label', { name: session.user.name });
      expect(await page.getAttribute('html', 'data-mode')).toBe('system');
      await page.getByRole('button', { name: label }).click();
      const menu = page.getByRole('menu', { name: label });
      await menu.waitFor();
      await page.waitForFunction(() => document.getAnimations().length === 0);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(
        violations.map(
          (violation) =>
            `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`
        )
      ).toEqual([]);
      expect(await menu.getByText(session.user.email).isVisible()).toBe(true);

      await menu.getByRole('menuitemradio', { name: t('accountMenu.dark') }).click();
      await page.waitForFunction(() => document.documentElement.dataset.mode === 'dark');
      await expect
        .poll(async () => (await context.cookies()).find((c) => c.name === 'gpool.mode')?.value)
        .toBe('dark');
      await page.reload({ waitUntil: 'networkidle' });
      expect(await page.getAttribute('html', 'data-mode')).toBe('dark');

      await page.getByRole('button', { name: label }).click();
      await menu.waitFor();
      expect(await menu.getByRole('menuitemradio').allTextContents()).toEqual([
        t('accountMenu.system'),
        t('accountMenu.light'),
        t('accountMenu.dark'),
      ]);
      await menu.getByRole('menuitem', { name: t('account.signOut') }).click();
      await page.waitForURL(`${base}/`);
      await page
        .getByRole('button', { name: `${t('language.label')} ${t('language.en')}` })
        .waitFor();
      expect(await page.getByRole('button', { name: label }).count()).toBe(0);
      expect((await context.cookies()).some((c) => c.name === sessionCookie)).toBe(false);
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });
});

describe("the keeper's pages", () => {
  it('are reached from the account menu on a phone, and show what a pasted list holds, under the policy', async () => {
    const context = await watchedContext({
      locale: 'en',
      colorScheme: 'light',
      viewport: { width: 390, height: 844 },
    });
    await context.addCookies([{ name: sessionCookie, value: 'keeper', url: base }]);
    const page = await context.newPage();
    try {
      await page.goto(`${base}/`, { waitUntil: 'networkidle' });

      const t = textsIn('en');
      const account = t('accountMenu.label', { name: session.user.name });
      const missing = t('rounds.missingResults', { count: 3 });
      await page.getByRole('button', { name: `${account}, ${missing}`, exact: true }).click();
      await page.getByRole('menuitem', { name: t('accountMenu.data') }).click();
      await page.getByRole('link', { name: 'European Championship 2028' }).click();
      await page.getByRole('link', { name: t('season.addTeams') }).click();
      await page.getByRole('textbox', { name: t('teamList.label') }).fill('A: Croatia, Spian\nZ');
      await page.getByRole('button', { name: t('pasteList.check') }).click();

      const problem = t('teamList.groupUnknown', { line: 2, text: 'Z' });
      await page.getByRole('alert').getByText(problem).waitFor();
      await page.waitForFunction(() => document.getAnimations().length === 0);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(
        violations.map(
          (violation) =>
            `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`
        )
      ).toEqual([]);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
      ).toBe(true);
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });
});

describe('a squad', () => {
  it('shows its numbers in one column on a phone, and what a pasted list holds, under the policy', async () => {
    const context = await watchedContext({
      locale: 'es',
      colorScheme: 'dark',
      viewport: { width: 390, height: 844 },
    });
    await context.addCookies([{ name: sessionCookie, value: 'keeper', url: base }]);
    const page = await context.newPage();
    try {
      await page.goto(`${base}/es/data/${euro.id}`, { waitUntil: 'networkidle' });

      const t = textsIn('es');
      const { en, es } = spain.names;
      await page.getByRole('link', { name: `${es} ${en}` }).click();
      await page.getByRole('link', { name: pedri.name }).waitFor();
      const starts = await page
        .locator('.ds-list-row__title')
        .evaluateAll((names) => names.map((name) => Math.round(name.getBoundingClientRect().x)));
      expect(starts).toHaveLength(3);
      expect(new Set(starts).size).toBe(1);

      await page.getByRole('link', { name: t('squad.add') }).click();
      await page.getByRole('textbox', { name: t('playerList.label') }).fill('a table');
      await page.getByRole('button', { name: t('pasteList.check') }).click();

      const problem = t('playerList.positionUnknown', { line: 3, text: 'Reserves' });
      await page.getByRole('alert').getByText(problem).waitFor();
      await page.getByRole('heading', { level: 3, name: t('positions.defenders') }).waitFor();
      await page.waitForFunction(() => document.getAnimations().length === 0);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(
        violations.map(
          (violation) =>
            `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`
        )
      ).toEqual([]);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
      ).toBe(true);
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });
});

describe('the matches', () => {
  it("show their kick-off in the browser's time zone, and what a pasted list holds, under the policy", async () => {
    const context = await watchedContext({
      locale: 'es',
      colorScheme: 'dark',
      timezoneId: 'America/Bogota',
      viewport: { width: 390, height: 844 },
    });
    await context.addCookies([{ name: sessionCookie, value: 'keeper', url: base }]);
    const page = await context.newPage();
    try {
      await page.goto(`${base}/es/data/${euro.id}`, { waitUntil: 'networkidle' });

      const t = textsIn('es');
      await page.getByText('vie, 12 jun, 14:00').waitFor();
      const cookie = (await context.cookies()).find(({ name }) => name === 'gpool.time-zone');
      expect(decodeURIComponent(cookie?.value ?? '')).toBe('America/Bogota');
      expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Lax' });

      await page.getByRole('link', { name: t('season.addMatches') }).click();
      await page.getByRole('textbox', { name: t('matchList.label') }).fill('a calendar');
      await page.getByRole('button', { name: t('pasteList.check') }).click();

      const problem = t('matchList.timeMissing', { line: 4, text: 'Spain - Italy' });
      await page.getByRole('alert').getByText(problem).waitFor();
      await page.getByText('sáb, 10 jun 2028, 11:00').waitFor();
      await page.waitForFunction(() => document.getAnimations().length === 0);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(
        violations.map(
          (violation) =>
            `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`
        )
      ).toEqual([]);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
      ).toBe(true);
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });
});

describe('live updates', () => {
  const whereTheServerIs = { locale: 'en', timezoneId: 'UTC' };
  const renamed = 'The new office';

  function renameTheOffice(): void {
    pools = [{ ...office, name: renamed }, family];
    live.changedAt = Date.now();
  }

  function letThePersonIn(): void {
    const { shortId } = office;
    invitations.set(office.inviteCode, { ...toOffice, standing: 'member', shortId });
    live.changedAt = Date.now();
  }

  async function asSomeoneWhoStays(visit: (page: Page) => Promise<void>): Promise<void> {
    const context = await watchedContext(whereTheServerIs);
    await context.addCookies([{ name: sessionCookie, value: 'person-who-stays', url: base }]);
    const page = await context.newPage();
    try {
      await visit(page);
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      live.changedAt = 0;
      live.afterThePools = () => undefined;
      pools = [office, family];
      invitations.set(office.inviteCode, toOffice);
      closeStreams();
      await context.close();
    }
  }

  it('show a pool that the person made in another window, and follow it from then on, through the proxy', async () => {
    pools = [office];
    const context = await watchedContext(whereTheServerIs);
    await context.addCookies([{ name: sessionCookie, value: 'person-who-stays', url: base }]);
    const page = await context.newPage();
    try {
      await listening(page, async () =>
        page.goto(`${base}/pools`, { waitUntil: 'domcontentloaded' })
      );
      expect(await page.getByText(family.name).count()).toBe(0);

      pools = [family, office];
      await listening(page, async () =>
        announce(`person:${session.user.id}`, 'pool.created', family.id)
      );

      await page.getByText(family.name).waitFor({ timeout: 10_000 });
      await expect.poll(() => streams.size, { timeout: 10_000, interval: 50 }).toBe(1);
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      pools = [office, family];
      closeStreams();
      await context.close();
    }
  });

  it('take a person from the invite link into the pool as soon as an admin lets them in', async () => {
    invitations.set(office.inviteCode, { ...toOffice, standing: 'asked' });
    await asSomeoneWhoStays(async (page) => {
      await listening(page, async () =>
        page.goto(`${base}${joinPath(office.inviteCode)}`, { waitUntil: 'domcontentloaded' })
      );
      await page.getByText(textsIn('en')('invitation.asked')).waitFor();

      letThePersonIn();
      announce(`person:${session.user.id}`, 'pool.joined', office.id);

      await page.waitForURL(`${base}${poolHome(office.shortId)}`, { timeout: 10_000 });
    });
  });

  it('take a person there too whom an admin let in before the stream of the invite link opened', async () => {
    invitations.set(office.inviteCode, { ...toOffice, standing: 'asked' });
    await asSomeoneWhoStays(async (page) => {
      const letStreamsIn = await holdStreams(page);
      await page.goto(`${base}${joinPath(office.inviteCode)}`, { waitUntil: 'domcontentloaded' });
      await page.getByText(textsIn('en')('invitation.asked')).waitFor();

      letThePersonIn();
      letStreamsIn();

      await page.waitForURL(`${base}${poolHome(office.shortId)}`, { timeout: 10_000 });
    });
  });

  it.each([
    ['at once', () => announce(`person:${session.user.id}`, 'pool.left', office.id)],
    ['when their phone wakes up', closeStreams],
  ])('lead a person out of a pool that an admin removed them from, %s', async (_when, happen) => {
    const context = await watchedContext(whereTheServerIs);
    await context.addCookies([{ name: sessionCookie, value: 'person-who-stays', url: base }]);
    const page = await context.newPage();
    try {
      await listening(page, async () =>
        page.goto(`${base}${poolPath(office.shortId)}`, { waitUntil: 'domcontentloaded' })
      );
      const t = textsIn('en');

      pools = [family];
      happen();

      await page.waitForURL(`${base}/pools`, { timeout: 10_000 });
      await page.getByText(t('leaving.notInIt', { pool: office.name })).waitFor();
      await page.getByRole('main').getByRole('link', { name: family.name }).waitFor();
      expect(await page.getByRole('link', { name: office.name }).count()).toBe(0);
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      pools = [office, family];
      closeStreams();
      await context.close();
    }
  });

  it.each([
    ['your pools', '/pools'],
    ['a page of a pool', poolHome(office.shortId)],
  ])('catch up on %s with a change that came before its stream opened', async (_which, path) => {
    await asSomeoneWhoStays(async (page) => {
      const letStreamsIn = await holdStreams(page);
      await page.goto(`${base}${path}`, { waitUntil: 'domcontentloaded' });
      await page.getByText(office.name).first().waitFor();

      renameTheOffice();
      letStreamsIn();

      await page.getByText(renamed).first().waitFor({ timeout: 10_000 });
      expect(await page.getByText(office.name, { exact: true }).count()).toBe(0);
    });
  });

  it('give an open page of a pool its new name in the tab too, and never an empty one', async () => {
    await asSomeoneWhoStays(async (page) => {
      const matches = textsIn('en')('nav.matches');
      await listening(page, async () =>
        page.goto(`${base}${poolHome(office.shortId)}`, { waitUntil: 'domcontentloaded' })
      );
      await watchTitles(page);

      renameTheOffice();
      announce(`pool:${office.id}`, 'pool.updated', office.id);

      await page.getByText(renamed).first().waitFor({ timeout: 10_000 });
      await page.waitForTimeout(500);
      expect(await page.evaluate(() => window.titles)).toEqual(
        [office.name, renamed].map((name) => tabTitle('en', matches, name))
      );
    });
  });

  it('catch up with a change that came after the top bar was drawn, and before the page was', async () => {
    await asSomeoneWhoStays(async (page) => {
      live.afterThePools = () => {
        live.afterThePools = () => undefined;
        renameTheOffice();
      };

      await page.goto(`${base}/pools`, { waitUntil: 'domcontentloaded' });

      await page.getByRole('main').getByText(renamed).waitFor({ timeout: 10_000 });
    });
  });

  it('catch up when the browser goes back to a page that it kept', async () => {
    await asSomeoneWhoStays(async (page) => {
      const t = textsIn('en');
      await page.goto(`${base}/pools`, { waitUntil: 'networkidle' });
      await page
        .getByRole('main')
        .getByRole('link', { name: t('pools.make') })
        .click();
      await page.getByRole('heading', { level: 1, name: t('pools.make') }).waitFor();

      renameTheOffice();
      await page.goBack();

      await page.waitForURL(`${base}/pools`);
      await page.getByRole('main').getByText(renamed).waitFor({ timeout: 10_000 });
    });
  });

  it('bring the top bar up to date too, once a person comes from a page that hears nothing', async () => {
    await asSomeoneWhoStays(async (page) => {
      const t = textsIn('en');
      const switcher = (name: string) =>
        page.getByRole('button', { name: `${t('pools.switch')}: ${name}` });
      await page.goto(`${base}/pools/new`, { waitUntil: 'networkidle' });

      renameTheOffice();
      await page.getByRole('button', { name: t('pools.switch') }).click();
      await page.getByRole('menuitem', { name: office.name }).click();

      await page.waitForURL(`${base}${poolHome(office.shortId)}`);
      await switcher(renamed).waitFor({ timeout: 10_000 });
      expect(await switcher(office.name).count()).toBe(0);
    });
  });

  it('refresh the competition data when the API says that a season changed, through the proxy, and keep its title', async () => {
    const context = await watchedContext(whereTheServerIs);
    await context.addCookies([{ name: sessionCookie, value: 'keeper-who-stays', url: base }]);
    const page = await context.newPage();
    try {
      await listening(page, async () =>
        page.goto(`${base}/data`, { waitUntil: 'domcontentloaded' })
      );
      await watchTitles(page);

      seasons = [{ ...euro, name: '2032' }];
      announce('seasons', 'season.updated', euro.id);

      await page.getByText('European Championship 2032').waitFor({ timeout: 10_000 });
      await page.waitForTimeout(500);
      expect(await page.evaluate(() => window.titles)).toEqual([
        tabTitle('en', textsIn('en')('data.title')),
      ]);
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      seasons = [euro, league];
      closeStreams();
      await context.close();
    }
  });

  it('leave what the keeper enters on a match alone, until the match has another result', async () => {
    const address = `/api/v1/matches/${opener.id}`;
    const context = await watchedContext(whereTheServerIs);
    await context.addCookies([{ name: sessionCookie, value: 'keeper-who-stays', url: base }]);
    const page = await context.newPage();
    try {
      await listening(page, async () =>
        page.goto(`${base}${matchPath(euro.id, opener.id)}`, { waitUntil: 'domcontentloaded' })
      );
      const t = textsIn('en');
      const team = spain.names.en;
      const goals = page.getByRole('textbox', { name: t('result.goals', { team }) });
      await page.getByRole('button', { name: t('result.moreGoals', { team }) }).click();
      expect(await goals.inputValue()).toBe('0');

      forKeepers.set(address, { ...openerDetail, kickOff: '2026-06-12T20:15:00.000Z' });
      announce('seasons', 'season.updated', euro.id);
      await page.getByText('20:15').waitFor({ timeout: 10_000 });
      expect(await goals.inputValue()).toBe('0');

      const result = { afterExtraTime: null, shootOut: null, bestPlayerId: null };
      forKeepers.set(address, {
        ...openerDetail,
        result: { ...result, afterNinetyMinutes: { home: 3, away: 1 } },
      });
      announce('seasons', 'season.updated', euro.id);
      await page.getByRole('button', { name: t('result.remove') }).waitFor({ timeout: 10_000 });
      expect(await goals.inputValue()).toBe('3');
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      forKeepers.set(address, openerDetail);
      closeStreams();
      await context.close();
    }
  });
});

describe('the language selector', () => {
  it('turns the page Spanish for someone signed out, under the policy', async () => {
    const context = await watchedContext({ locale: 'en', colorScheme: 'dark' });
    const page = await context.newPage();
    try {
      await page.goto(`${base}/`, { waitUntil: 'networkidle' });

      const t = textsIn('en');
      await page
        .getByRole('button', { name: `${t('language.label')} ${t('language.en')}` })
        .click();
      const menu = page.getByRole('menu', { name: t('language.label') });
      await menu.waitFor();
      await page.waitForFunction(() => document.getAnimations().length === 0);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(
        violations.map(
          (violation) =>
            `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`
        )
      ).toEqual([]);
      expect(
        await menu.getByRole('menuitem', { name: t('language.en') }).getAttribute('aria-current')
      ).toBe('page');

      await menu.getByRole('menuitem', { name: t('language.es') }).click();
      await page.waitForURL(`${base}/es`);
      expect(await page.getAttribute('html', 'lang')).toBe('es');

      const es = textsIn('es');
      await page
        .getByRole('button', { name: `${es('language.label')} ${es('language.es')}` })
        .waitFor();
      expect(await context.cookies()).toEqual([]);
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });

  it('sits in the top bar beside the account menu on a phone, as an icon, and turns the page English', async () => {
    const context = await watchedContext({
      locale: 'es',
      colorScheme: 'light',
      viewport: { width: 390, height: 844 },
    });
    await context.addCookies([{ name: sessionCookie, value: 'stand-in', url: base }]);
    const page = await context.newPage();
    try {
      await page.goto(`${base}/es/account`, { waitUntil: 'networkidle' });

      const es = textsIn('es');
      const selector = page.getByRole('button', {
        name: `${es('language.label')} ${es('language.es')}`,
      });
      const account = page.getByRole('button', {
        name: es('accountMenu.label', { name: session.user.name }),
      });
      const own = await selector.boundingBox();
      const beside = await account.boundingBox();
      if (own === null || beside === null) {
        throw new Error('the top bar lacks the selector or the account menu');
      }
      expect(Math.abs(own.y + own.height / 2 - (beside.y + beside.height / 2))).toBeLessThan(1);
      expect(own.x + own.width).toBeLessThanOrEqual(beside.x);
      expect(await page.locator('.ds-language-selector__current').isVisible()).toBe(false);

      await selector.click();
      const menu = page.getByRole('menu', { name: es('language.label') });
      await menu.getByRole('menuitem', { name: es('language.en') }).click();
      await page.waitForURL(`${base}/account`);
      expect(await page.getAttribute('html', 'lang')).toBe('en');
      const t = textsIn('en');
      await page
        .getByRole('button', { name: `${t('language.label')} ${t('language.en')}` })
        .waitFor();
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });
});

describe('the language in the address', () => {
  it('stays English for a Spanish browser, and drops the English prefix', async () => {
    const context = await watchedContext({ locale: 'es', colorScheme: 'light' });
    const page = await context.newPage();
    try {
      const start = await page.goto(`${base}/`, { waitUntil: 'networkidle' });

      expect(start?.request().redirectedFrom()).toBeNull();
      expect(page.url()).toBe(`${base}/`);
      expect(await page.getAttribute('html', 'lang')).toBe('en');

      await page.goto(`${base}/en/sign-in`, { waitUntil: 'networkidle' });

      expect(page.url()).toBe(`${base}/sign-in`);
      expect(await page.getAttribute('html', 'lang')).toBe('en');
      expect(await context.cookies()).toEqual([]);
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });
});

describe('browser monitoring', () => {
  it('never sends the name of a pool, which stands in the title of its pages', async () => {
    const context = await watchedContext({ locale: 'en' });
    await context.addCookies([{ name: sessionCookie, value: 'person', url: base }]);
    const posts: string[] = [];
    await context.route(`${base}/rum`, async (route) => {
      posts.push(route.request().postData() ?? '');
      await route.fulfill({ status: 204 });
    });
    const page = await context.newPage();
    try {
      await page.goto(`${base}${poolHome(office.shortId)}`, { waitUntil: 'networkidle' });
      expect(await page.title()).toContain(office.name);
      await expect.poll(() => posts.length, { timeout: 10_000 }).toBeGreaterThan(0);

      expect(posts.join('\n')).toContain(office.shortId);
      expect(posts.join('\n')).not.toContain(office.name);
    } finally {
      await context.close();
    }
  });

  it("sends Faro's telemetry to the app's own address, naming the app, without the query", async () => {
    const context = await watchedContext();
    const posts: string[] = [];
    await context.route(`${base}/rum`, async (route) => {
      posts.push(route.request().postData() ?? '');
      await route.fulfill({ status: 204 });
    });
    const page = await context.newPage();
    try {
      await page.goto(`${base}/?email=ada%40example.com`, { waitUntil: 'networkidle' });
      const deadline = Date.now() + 10_000;
      while (posts.length === 0 && Date.now() < deadline) {
        await page.waitForTimeout(100);
      }

      const sent = posts.join('\n');
      expect(sent).toContain('"name":"gpool-web"');
      expect(sent).toContain('"environment":"test"');
      expect(sent).not.toContain('ada');
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });
});
