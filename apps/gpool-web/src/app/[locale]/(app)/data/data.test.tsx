import { createServer, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { testLocale } from '../../../../../test/locale.ts';
import {
  euro,
  final,
  finalDetail,
  finals,
  league,
  listed,
  matchday,
  opener,
  openerDetail,
  pedri,
  portugal,
  raya,
  ronaldo,
  semiFinal,
  semiFinalDetail,
  simon,
  spain,
  squadOfPortugal,
  squadOfSpain,
} from '../../../../../test/seasons.ts';
import { asHtml, textsIn } from '../../../../../test/texts.ts';
import { messagesOf } from '../../../../i18n/messages.ts';
import {
  type BracketFlaw,
  type Match,
  type MatchDetail,
  matchPath,
  type RoundDetail,
  roundPath,
  type SeasonDetail,
  type TeamDetail,
  teamPath,
} from '../../../../lib/seasons.ts';

const keeper = vi.hoisted(() => ({ requireKeeper: vi.fn(async (_returnTo: string) => {}) }));
const log = vi.hoisted(() => ({ warn: vi.fn() }));

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ cookie: 'gpool.session_token=abc' }),
}));
vi.mock('../../../../lib/keeper.ts', () => keeper);
vi.mock('../../../../lib/logger.ts', () => ({ getLogger: () => log }));
vi.mock('../../../../lib/config.ts', () => ({
  getConfig: () => ({ API_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}` }),
}));

let server: Server;
let answer: (response: ServerResponse, path: string) => void;
let seen: { readonly path: string | undefined; readonly cookie: string | undefined }[];
const t = textsIn('en');

function json(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { 'content-type': 'application/json' });
  response.end(JSON.stringify(body));
}

function withSquad(team: TeamDetail): typeof answer {
  return (response, path) => json(response, 200, path.startsWith('/api/v1/teams/') ? team : euro);
}

beforeEach(async () => {
  seen = [];
  answer = withSquad(squadOfSpain);
  server = createServer(({ url = '', headers }, response) => {
    seen.push({ path: url, cookie: headers.cookie });
    answer(response, url);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
});

afterEach(async () => {
  await new Promise((resolve) => server.close(resolve));
  vi.clearAllMocks();
});

function render(page: ReactNode): string {
  const locale = testLocale.current;
  return renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={messagesOf(locale)} timeZone="UTC">
      <QueryClientProvider client={new QueryClient()}>{page}</QueryClientProvider>
    </NextIntlClientProvider>
  );
}

function linksIn(html: string): string[] {
  return [...html.matchAll(/<a [^>]*href="([^"]+)"/g)].map(([, href]) => href ?? '');
}

function rowsIn(html: string): string[] {
  return [...html.matchAll(/<li[^>]*>(.*?)<\/li>/g)].map(([, row]) => textOf(row ?? ''));
}

function textOf(html: string): string {
  return html
    .replaceAll(/<[^>]+>/g, ' ')
    .replaceAll(/\s+/g, ' ')
    .trim();
}

describe('the list of competitions', () => {
  async function list(search: Record<string, string> = {}): Promise<string> {
    const { default: CompetitionData } = await import('./page.tsx');
    return render(await CompetitionData({ searchParams: Promise.resolve(search) }));
  }

  it('is for the keeper, and says which season still lacks results or teams', async () => {
    const played = { ...listed(euro), id: league.id };
    const young = { ...listed(euro), missingResults: 0 };
    answer = (response) => json(response, 200, { items: [young, played, listed(league)] });

    const html = await list();

    expect(keeper.requireKeeper).toHaveBeenCalledWith('/data');
    expect(seen).toEqual([{ path: '/api/v1/seasons', cookie: 'gpool.session_token=abc' }]);
    expect(linksIn(html)).toEqual([
      '/data/new',
      `/data/${euro.id}`,
      `/data/${league.id}`,
      `/data/${league.id}`,
    ]);
    expect(textOf(html)).toContain(
      'European Championship 2028 16 teams and 32 matches 2 of 16 teams'
    );
    expect(textOf(html)).toContain('16 teams and 32 matches One result missing');
    expect(textOf(html)).toContain('First Division 2028-29 2 teams and 2 matches All teams');
  });

  it('calls the competitions by their Spanish names in Spanish', async () => {
    testLocale.current = 'es';
    answer = (response) => json(response, 200, { items: [listed(euro)] });

    const html = await list();

    expect(textOf(html)).toContain('Eurocopa 2028 16 equipos y 32 partidos Falta un resultado');
    expect(linksIn(html)).toEqual(['/es/data/new', `/es/data/${euro.id}`]);
  });

  it('says when there is none yet', async () => {
    answer = (response) => json(response, 200, { items: [] });

    const html = await list();

    expect(html).toContain(asHtml(t('data.emptyTitle')));
    expect(html).toContain(asHtml(t('data.emptyText')));
  });

  it('goes on to the older ones, and asks the API for them', async () => {
    answer = (response) => json(response, 200, { items: [listed(euro)], nextCursor: 'next page' });

    const html = await list({ cursor: 'this page' });

    expect(seen[0]?.path).toBe('/api/v1/seasons?cursor=this%20page');
    expect(linksIn(html)).toContain('/data?cursor=next%20page');
  });

  it('says so when the API refuses the list or drops the connection', async () => {
    answer = (response) => json(response, 500, { title: 'Broken' });
    expect(await list()).toContain(asHtml(t('data.loadFailed')));

    answer = (response) => response.socket?.destroy();
    expect(await list()).toContain(asHtml(t('data.loadFailed')));
    expect(log.warn).toHaveBeenCalledWith({
      event: 'api.unreachable',
      error: expect.any(Error),
    });
  });
});

describe('one season', () => {
  function lacking(...flaws: BracketFlaw[]): SeasonDetail {
    return { ...euro, bracket: { flaws } };
  }

  async function one(season: SeasonDetail = euro) {
    answer = (response) => json(response, 200, season);
    const { default: SeasonPage } = await import('./[seasonId]/page.tsx');
    return render(await SeasonPage({ params: Promise.resolve({ seasonId: season.id }) }));
  }

  it('shows the missing results first, then its teams by group and its rounds', async () => {
    const inBracket = euro.bracket?.flaws.map(({ match, roundId }) =>
      match === null ? roundPath(euro.id, roundId) : `${matchPath(euro.id, match.id)}/edit`
    ) as string[];
    const html = await one();
    const text = textOf(html);

    expect(keeper.requireKeeper).toHaveBeenCalledWith(`/data/${euro.id}`);
    expect(html).toContain('<h1 class="ds-page-header__title">European Championship 2028</h1>');
    expect(text).toContain('Teams 2 of 16 Matches 3 of 32 Missing results Spain – Portugal');
    expect(text).toContain('Fri, Jun 12, 19:00 Teams Add teams');
    expect(text).toContain(
      'Group A 2 of 4 Spain España 3 players Portugal No players yet Group B 0 of 4 No team yet'
    );
    expect(text).toContain(
      'Rounds Add matches Matchday 1 1 of 8 matches One result missing Matchday 2 0 of 8 matches'
    );
    expect(text).toContain('Final 1 of 1 match');
    expect(linksIn(html)).toEqual([
      '/data',
      `/data/${euro.id}/edit`,
      matchPath(euro.id, opener.id),
      `/data/${euro.id}/teams/new`,
      teamPath(euro.id, spain.id),
      teamPath(euro.id, portugal.id),
      `/data/${euro.id}/matches/new`,
      ...euro.stages.flatMap(({ rounds }) => rounds.map(({ id }) => roundPath(euro.id, id))),
      ...inBracket,
      `/data/new?from=${euro.id}`,
    ]);
  });

  it('names eight matches without a result at most, and counts the rest', async () => {
    const waiting = (count: number) => ({
      ...euro,
      matchesWithoutResult: Array.from({ length: count }, (_, at) => ({
        ...opener,
        id: `match-${at}`,
      })),
    });

    expect(textOf(await one(waiting(8)))).not.toContain('more match');
    const html = await one(waiting(10));

    expect(linksIn(html).filter((link) => link.includes('/matches/match-'))).toHaveLength(8);
    expect(html).toContain(asHtml(t('season.moreWaiting', { count: 2 })));
  });

  it('says that the bracket is whole, once some knockout match is known', async () => {
    const early = euro.stages.map(({ rounds, ...stage }) => ({
      ...stage,
      rounds: rounds.map((round) => ({ ...round, knownMatches: 0 })),
    }));

    expect(textOf(await one(lacking()))).toContain(
      `${t('season.bracket')} ${t('season.bracketWhole')}`
    );
    for (const season of [{ ...lacking(), stages: early }, league]) {
      expect(await one(season)).not.toContain(asHtml(t('season.bracketWhole')));
    }
  });

  it('names what the bracket lacks, a row for each match, and leads to where it is mended', async () => {
    const { roundId } = semiFinal;
    const unnumbered = { ...semiFinal, id: 'd4', number: null, homeTeam: null, homeOrigin: '3DEF' };
    const quarterFinals = euro.stages[1]?.rounds[0]?.id ?? '';
    const about = (
      match: Match | null,
      code: BracketFlaw['code'],
      origin: string | null = null
    ) => ({
      code,
      roundId,
      match,
      origin,
    });

    const html = await one(
      lacking(
        { ...about(null, 'matches_missing'), roundId: quarterFinals },
        about(unnumbered, 'number_missing'),
        about(unnumbered, 'origin_missing'),
        about(unnumbered, 'origin_unknown', '3DEF'),
        about(semiFinal, 'number_twice'),
        about(semiFinal, 'origin_twice', 'W25'),
        about(semiFinal, 'goes_nowhere', 'W29'),
        about(null, 'goes_nowhere', '2C')
      )
    );

    const [, section = ''] = html.split(asHtml(t('season.bracketHint')));
    expect(rowsIn(section)).toEqual([
      'Quarter-finals matches are missing',
      '3rd in group D/E/F – Winner of match 27 Fri, Jul 5, 19:00 · no number · a place is missing · this season has no 3D/E/F',
      'Spain – Winner of match 27 Match 29 · Fri, Jul 5, 19:00 · another match has this number · another match has W25 too · leads to no match',
      '2C leads to no match',
    ]);
    expect(linksIn(section).slice(0, 4)).toEqual([
      roundPath(euro.id, quarterFinals),
      `${matchPath(euro.id, 'd4')}/edit`,
      `${matchPath(euro.id, semiFinal.id)}/edit`,
      roundPath(euro.id, roundId),
    ]);
  });

  it('names eight flaws of the bracket at most, and counts the rest', async () => {
    const flaws = Array.from({ length: 10 }, (_, at) => ({
      code: 'number_missing' as const,
      roundId: semiFinal.roundId,
      match: { ...semiFinal, id: `match-${at}` },
      origin: null,
    }));

    expect(textOf(await one(lacking(...flaws.slice(2))))).not.toContain('more.');
    const html = await one(lacking(...flaws));

    expect(linksIn(html).filter((link) => link.includes('/matches/match-'))).toHaveLength(8);
    expect(html).toContain(asHtml(t('season.moreFlaws', { count: 2 })));
  });

  it('asks for teams before matches', async () => {
    const html = await one({ ...euro, knownTeams: 0, teams: [], matchesWithoutResult: [] });

    expect(html).not.toContain(asHtml(t('season.addMatches')));
    expect(html).not.toContain(asHtml(t('season.waiting')));
    expect(linksIn(html)).toContain(`/data/${euro.id}/teams/new`);
  });

  it('shows a league as one table without a name, and a team that lost its group', async () => {
    const html = await one(league);
    const text = textOf(html);

    expect(text).toContain('Matches 2 of 2 Rounds Update matches Matchday 1 1 of 1 match');
    expect(text.indexOf('Rounds')).toBeLessThan(text.indexOf('Athletic Club'));

    expect(html).not.toContain(asHtml(t('season.group', { name: '' })).trim());
    expect(textOf(html)).toContain(
      '1 of 2 Athletic Club One player Without a group Real Unión No players yet'
    );
    expect(linksIn(html)).not.toContain(`/data/${league.id}/teams/new`);
  });

  it('answers 404 for one that is gone, and for an id that is none', async () => {
    const { default: SeasonPage } = await import('./[seasonId]/page.tsx');

    for (const status of [404, 400]) {
      answer = (response) => json(response, status, { title: 'No' });
      await expect(
        SeasonPage({ params: Promise.resolve({ seasonId: 'x' }) })
      ).rejects.toHaveProperty('digest', 'NEXT_HTTP_ERROR_FALLBACK;404');
    }
  });

  it('fails when the API answers anything else', async () => {
    const { default: SeasonPage } = await import('./[seasonId]/page.tsx');
    answer = (response) => json(response, 500, { title: 'Broken' });

    await expect(SeasonPage({ params: Promise.resolve({ seasonId: euro.id }) })).rejects.toThrow(
      'the API answered 500 for a season'
    );
  });
});

describe('a new season', () => {
  async function form(search: Record<string, string> = {}): Promise<string> {
    const { default: NewSeasonPage } = await import('./new/page.tsx');
    return render(await NewSeasonPage({ searchParams: Promise.resolve(search) }));
  }

  it('asks for the names of a new competition, and offers 24 teams', async () => {
    const html = await form();

    expect(keeper.requireKeeper).toHaveBeenCalledWith('/data/new');
    expect(seen).toEqual([]);
    expect(html).toContain(`${asHtml(t('seasonForm.newTitle'))}</h1>`);
    expect(html).toContain(asHtml(t('seasonForm.nameEn')));
    expect(html).toMatch(/<input(?=[^>]*value="24")(?=[^>]*checked="")[^>]*>/);
  });

  it('starts from another season: the same competition, and the same format', async () => {
    const html = await form({ from: euro.id });

    expect(keeper.requireKeeper).toHaveBeenCalledWith(`/data/new?from=${euro.id}`);
    expect(html).toContain(
      asHtml(t('seasonForm.nextTitle', { competition: 'European Championship' }))
    );
    expect(html).not.toContain(asHtml(t('seasonForm.nameEn')));
    expect(html).toMatch(/<input(?=[^>]*value="16")(?=[^>]*checked="")[^>]*>/);
    expect(html).toMatch(/<input(?=[^>]*name="thirdPlace")(?=[^>]*checked="")[^>]*>/);
    expect(linksIn(html)).toEqual(['/data', `/data/${euro.id}`]);
  });
});

describe('the pages of one season', () => {
  it('edit its names, and delete it', async () => {
    const { default: EditSeasonPage } = await import('./[seasonId]/edit/page.tsx');

    const html = render(await EditSeasonPage({ params: Promise.resolve({ seasonId: euro.id }) }));

    expect(keeper.requireKeeper).toHaveBeenCalledWith(`/data/${euro.id}/edit`);
    expect(html).toContain('value="European Championship"');
    expect(html).toContain('value="Eurocopa"');
    expect(html).toContain('value="2028"');
    expect(html).toContain(`${asHtml(t('seasonForm.delete'))}</button>`);
  });

  it('add teams to its groups', async () => {
    const { default: AddTeamsPage } = await import('./[seasonId]/teams/new/page.tsx');

    const html = render(await AddTeamsPage({ params: Promise.resolve({ seasonId: euro.id }) }));

    expect(keeper.requireKeeper).toHaveBeenCalledWith(`/data/${euro.id}/teams/new`);
    expect(html).toContain(asHtml(t('teamList.hintGroups')));
    expect(html).toContain(`${asHtml(t('pasteList.check'))}</button>`);
  });
});

describe('one team', () => {
  const address = teamPath(euro.id, spain.id);
  const params = Promise.resolve({ seasonId: euro.id, teamId: spain.id });

  async function one(teamId = spain.id): Promise<string> {
    const { default: TeamPage } = await import('./[seasonId]/teams/[teamId]/page.tsx');
    return render(await TeamPage({ params: Promise.resolve({ seasonId: euro.id, teamId }) }));
  }

  it('shows its squad by position, each player with a number or a gap for it', async () => {
    const html = await one();

    expect(keeper.requireKeeper).toHaveBeenCalledWith(address);
    expect(seen.map(({ path }) => path).sort()).toEqual([
      `/api/v1/seasons/${euro.id}`,
      `/api/v1/teams/${spain.id}`,
    ]);
    expect(html).toContain('<h1 class="ds-page-header__title">Spain</h1>');
    expect(textOf(html)).toContain('España Edit Players 3 Group A Players Add players');
    expect(textOf(html)).toContain('Goalkeepers 2 23 Unai Simón David Raya Midfielders 1 20 Pedri');
    expect(linksIn(html)).toEqual([
      '/data',
      `/data/${euro.id}`,
      `${address}/edit`,
      `${address}/players/new`,
      `${address}/players/${simon.id}`,
      `${address}/players/${raya.id}`,
      `${address}/players/${pedri.id}`,
    ]);
  });

  it('names the parts of a team in Spanish, for men and women alike', async () => {
    testLocale.current = 'es';

    const html = await one();

    expect(html).toContain('<h1 class="ds-page-header__title">España</h1>');
    expect(textOf(html)).toContain('Portería 2 23 Unai Simón David Raya Centro del campo 1');
    expect(linksIn(html)).toContain(`/es${address}/players/${simon.id}`);
  });

  it('says when nobody is in its squad yet, and names no group that it lacks', async () => {
    answer = withSquad({ ...squadOfSpain, groupId: null, players: [] });

    const html = await one();

    expect(html).toContain(asHtml(t('squad.emptyTitle')));
    expect(html).toContain(asHtml(t('squad.emptyText')));
    expect(html).not.toContain(`>${t('squad.group')}<`);
  });

  it('answers 404 for a team of another season, and for one that is gone', async () => {
    answer = withSquad({ ...squadOfSpain, seasonId: league.id });
    await expect(one()).rejects.toHaveProperty('digest', 'NEXT_HTTP_ERROR_FALLBACK;404');

    answer = (response, path) =>
      path.startsWith('/api/v1/teams/')
        ? json(response, 404, { title: 'No' })
        : json(response, 200, euro);
    await expect(one('x')).rejects.toHaveProperty('digest', 'NEXT_HTTP_ERROR_FALLBACK;404');
  });

  it('has a page for its names and its group', async () => {
    const { default: EditTeamPage } = await import('./[seasonId]/teams/[teamId]/edit/page.tsx');

    const html = render(await EditTeamPage({ params }));

    expect(keeper.requireKeeper).toHaveBeenCalledWith(`${address}/edit`);
    expect(html).toContain('<h1 class="ds-page-header__title">Spain</h1>');
    expect(html).toContain('value="España"');
    expect(html).toContain(asHtml(t('season.group', { name: 'A' })));
    expect(html).toContain(`${asHtml(t('team.remove'))}</button>`);
    expect(linksIn(html)).toEqual(['/data', `/data/${euro.id}`, address]);
  });

  it('has a page to paste its players', async () => {
    const { default: AddPlayersPage } = await import(
      './[seasonId]/teams/[teamId]/players/new/page.tsx'
    );

    const html = render(await AddPlayersPage({ params }));

    expect(keeper.requireKeeper).toHaveBeenCalledWith(`${address}/players/new`);
    expect(html).toContain(asHtml(t('playerList.hint')));
    expect(html).toContain(`${asHtml(t('pasteList.check'))}</button>`);
    expect(linksIn(html)).toEqual(['/data', `/data/${euro.id}`, address]);
  });

  it('has a page for each player, and answers 404 for one of another team', async () => {
    const { default: PlayerPage } = await import(
      './[seasonId]/teams/[teamId]/players/[playerId]/page.tsx'
    );
    const pageOf = async (playerId: string) =>
      PlayerPage({ params: Promise.resolve({ ...(await params), playerId }) });

    const html = render(await pageOf(simon.id));

    expect(keeper.requireKeeper).toHaveBeenCalledWith(`${address}/players/${simon.id}`);
    expect(html).toContain('<h1 class="ds-page-header__title">Unai Simón</h1>');
    expect(html).toContain('value="23"');
    expect(html).toContain(asHtml(t('positions.goalkeeper')));
    expect(html).toContain(`${asHtml(t('player.remove'))}</button>`);
    expect(linksIn(html)).toEqual(['/data', `/data/${euro.id}`, address]);
    await expect(pageOf(euro.id)).rejects.toHaveProperty('digest', 'NEXT_HTTP_ERROR_FALLBACK;404');
  });
});

describe('one round', () => {
  async function one(round: RoundDetail, season: SeasonDetail = euro): Promise<string> {
    answer = (response, path) =>
      json(response, 200, path.startsWith('/api/v1/rounds/') ? round : season);
    const { default: RoundPage } = await import('./[seasonId]/rounds/[roundId]/page.tsx');
    return render(
      await RoundPage({ params: Promise.resolve({ seasonId: euro.id, roundId: round.id }) })
    );
  }

  it('shows its matches by kick-off, and which of them lack a result', async () => {
    const html = await one(matchday);

    expect(keeper.requireKeeper).toHaveBeenCalledWith(roundPath(euro.id, matchday.id));
    expect(seen.map(({ path }) => path).sort()).toEqual([
      `/api/v1/rounds/${matchday.id}`,
      `/api/v1/seasons/${euro.id}`,
    ]);
    expect(html).toContain('<h1 class="ds-page-header__title">Matchday 1</h1>');
    expect(textOf(html)).toContain('1 of 8 matches Add matches');
    expect(textOf(html)).toContain('Spain – Portugal Fri, Jun 12, 19:00 No result yet');
    expect(linksIn(html)).toEqual([
      '/data',
      `/data/${euro.id}`,
      `/data/${euro.id}/matches/new`,
      matchPath(euro.id, opener.id),
    ]);
  });

  it('shows the score of a match and how it ended', async () => {
    const html = await one(finals);

    expect(textOf(html)).toContain('Portugal – Spain Sun, Jul 12, 18:00 · 3–4 on penalties 2–2');
    expect(html).not.toContain(asHtml(t('season.addMatches')));

    const { result } = final;
    if (result === null) {
      throw new Error('the final has a result');
    }
    const early = { ...final, result: { ...result, afterExtraTime: null, shootOut: null } };
    const late = { ...final, id: 'late', result: { ...result, shootOut: null } };
    const text = textOf(await one({ ...finals, matches: [early, late] }));

    expect(text).toContain('Sun, Jul 12, 18:00 1–1');
    expect(text).toContain('Sun, Jul 12, 18:00 · after extra time 2–2');
  });

  it('says where a team comes from while it is not known yet', async () => {
    const places = { ...semiFinal, id: 'places', homeTeam: null, homeOrigin: '1A' };
    const third = { ...places, id: 'third', number: null, awayOrigin: '3DEF' };
    const last = { ...places, id: 'last', number: 31, homeOrigin: 'L29', awayOrigin: '4A' };
    const matches = [semiFinal, places, third, last];

    expect(rowsIn(await one({ ...finals, kind: 'semi_finals', matches })).slice(-4)).toEqual([
      'Spain – Winner of match 27 Match 29 · Fri, Jul 5, 19:00',
      '1st in group A – Winner of match 27 Match 29 · Fri, Jul 5, 19:00',
      '1st in group A – 3rd in group D/E/F Fri, Jul 5, 19:00',
      'Loser of match 29 – 4th in group A Match 31 · Fri, Jul 5, 19:00',
    ]);
  });

  it('says it in Spanish, also when nobody knows where a team comes from', async () => {
    testLocale.current = 'es';
    const places = { ...semiFinal, id: 'places', homeTeam: null, homeOrigin: '2B' };
    const half = { ...semiFinal, id: 'half', awayOrigin: null };
    const both = { ...half, id: 'both', homeTeam: null, homeOrigin: null };
    const last = { ...places, id: 'last', homeOrigin: 'L29', awayOrigin: '3DEF' };
    const matches = [places, half, both, last];

    const html = await one({ ...finals, kind: 'semi_finals', matches });

    expect(textOf(html)).toContain('Semifinales');
    expect(rowsIn(html).slice(-4)).toEqual([
      '2.º del grupo B – Ganador del partido 27 Partido 29 · vie, 5 jul, 19:00',
      'España – por decidir Partido 29 · vie, 5 jul, 19:00',
      'Equipos por decidir Partido 29 · vie, 5 jul, 19:00',
      'Perdedor del partido 29 – 3.º del grupo D/E/F Partido 29 · vie, 5 jul, 19:00',
    ]);
  });

  it('says how to add matches when it has none', async () => {
    const html = await one({ ...matchday, matches: [] });

    expect(html).toContain(asHtml(t('rounds.emptyTitle')));
    expect(html).toContain(asHtml(t('rounds.emptyText')));
    expect(linksIn(html)).toContain(`/data/${euro.id}/matches/new`);
  });

  it('answers 404 for a round of another season', async () => {
    await expect(one({ ...matchday, seasonId: league.id })).rejects.toHaveProperty(
      'digest',
      'NEXT_HTTP_ERROR_FALLBACK;404'
    );
  });
});

describe('one match', () => {
  function withMatch(match: MatchDetail): typeof answer {
    return (response, path) => {
      if (path.startsWith('/api/v1/teams/')) {
        json(response, 200, path.endsWith(spain.id) ? squadOfSpain : squadOfPortugal);
      } else {
        json(response, 200, path.startsWith('/api/v1/matches/') ? match : euro);
      }
    };
  }

  async function one(match: MatchDetail): Promise<string> {
    answer = withMatch(match);
    const { default: MatchPage } = await import('./[seasonId]/matches/[matchId]/page.tsx');
    return render(
      await MatchPage({ params: Promise.resolve({ seasonId: euro.id, matchId: match.id }) })
    );
  }

  async function edit(match: MatchDetail): Promise<string> {
    answer = withMatch(match);
    const { default: EditMatchPage } = await import('./[seasonId]/matches/[matchId]/edit/page.tsx');
    return render(
      await EditMatchPage({ params: Promise.resolve({ seasonId: euro.id, matchId: match.id }) })
    );
  }

  it('says its group, its round and its kick-off, and takes the result', async () => {
    const html = await one(openerDetail);

    expect(keeper.requireKeeper).toHaveBeenCalledWith(matchPath(euro.id, opener.id));
    expect(html).toContain('<h1 class="ds-page-header__title">Spain – Portugal</h1>');
    expect(textOf(html)).toContain('Group A · Matchday 1 · Fri, Jun 12, 2026, 19:00');
    expect(html).toContain(`aria-label="${asHtml(t('result.goals', { team: 'Spain' }))}"`);
    expect(html).not.toContain(asHtml(t('result.ended')));
    expect(html).toContain(`${asHtml(t('result.save'))}</button>`);
    expect(html).not.toContain(asHtml(t('result.remove')));
    expect(linksIn(html)).toEqual([
      '/data',
      `/data/${euro.id}`,
      roundPath(euro.id, matchday.id),
      `${matchPath(euro.id, opener.id)}/edit`,
    ]);
  });

  it('shows a knockout match with its result, which can go', async () => {
    const html = await one(finalDetail);
    const text = textOf(html);

    expect(text).toContain('Final · Sun, Jul 12, 2026, 18:00');
    expect(text).not.toContain('Group A');
    expect(text).toContain(t('result.beforeKicksHint'));
    expect(text).toContain(`${pedri.name} · Spain`);
    expect(text).not.toContain(ronaldo.name);
    expect(html).toContain(`${asHtml(t('result.remove'))}</button>`);
  });

  it('waits for both teams, and for the kick-off', async () => {
    const open = await one(semiFinalDetail);
    const early = await one({ ...openerDetail, kickOff: '2126-06-12T19:00:00.000Z' });

    expect(open).toContain('Spain – Winner of match 27</h1>');
    expect(textOf(open)).toContain('Semi-finals · Match 29 · Fri, Jul 5, 2126, 19:00');
    expect(open).toContain(asHtml(t('match.teamsFirst')));
    expect(early).toContain(asHtml(t('match.notStarted')));
    for (const html of [open, early]) {
      expect(html).not.toContain(asHtml(t('result.save')));
    }
    expect(seen.some(({ path }) => path?.startsWith('/api/v1/teams/'))).toBe(false);
  });

  it('answers 404 for a match of another season', async () => {
    await expect(one({ ...openerDetail, seasonId: league.id })).rejects.toHaveProperty(
      'digest',
      'NEXT_HTTP_ERROR_FALLBACK;404'
    );
  });

  it('has a page for its teams and its kick-off, in the time zone of the page', async () => {
    const html = await edit(openerDetail);

    expect(keeper.requireKeeper).toHaveBeenCalledWith(`${matchPath(euro.id, opener.id)}/edit`);
    expect(html).toContain('value="2026-06-12T19:00"');
    expect(html).toContain(asHtml(t('matchForm.kickOffHint', { zone: 'UTC' })));
    expect(html).not.toContain(asHtml(t('matchForm.bracket')));
    expect(html).toContain(`${asHtml(t('matchForm.remove'))}</button>`);
    expect(linksIn(html)).toEqual([
      '/data',
      `/data/${euro.id}`,
      roundPath(euro.id, matchday.id),
      matchPath(euro.id, opener.id),
    ]);
  });

  it('has the place of a knockout match in the bracket too', async () => {
    const html = await edit({ ...semiFinalDetail, awayOrigin: '3DEF' });

    expect(textOf(html)).toContain(`${t('matchForm.bracket')} ${t('matchForm.bracketHint')}`);
    for (const value of ['29', 'W25', '3D/E/F']) {
      expect(html).toContain(`value="${value}"`);
    }
  });

  it('keeps its teams and its kick-off while it has a result', async () => {
    const inBracket = await edit(finalDetail);
    const inGroup = await edit({ ...openerDetail, result: finalDetail.result });

    for (const html of [inBracket, inGroup]) {
      expect(html).toContain(asHtml(t('matchForm.hasResult')));
      expect(html).not.toContain(asHtml(t('matchForm.kickOff')));
      expect(html).not.toContain(asHtml(t('matchForm.remove')));
    }
    expect(inBracket).toContain(asHtml(t('matchForm.bracket')));
    expect(inBracket).toContain(`${asHtml(t('matchForm.save'))}</button>`);
    expect(inGroup).not.toContain(asHtml(t('matchForm.save')));
  });
});

describe('the matches of a season', () => {
  it('come from a pasted list, with a field for its time zone', async () => {
    const { default: AddMatchesPage } = await import('./[seasonId]/matches/new/page.tsx');

    const html = render(await AddMatchesPage({ params: Promise.resolve({ seasonId: euro.id }) }));

    expect(keeper.requireKeeper).toHaveBeenCalledWith(`/data/${euro.id}/matches/new`);
    expect(html).toContain(asHtml(t('matchList.hint')));
    expect(html).toContain('maxLength="50000"');
    expect(html).toContain(asHtml(t('matchList.ownZone', { zone: 'UTC' })));
    expect(html).toContain(`${asHtml(t('pasteList.check'))}</button>`);
    expect(linksIn(html)).toEqual(['/data', `/data/${euro.id}`]);
  });

  it('show in the time zone of the browser on every page of the area', async () => {
    const { default: DataLayout } = await import('./layout.tsx');

    expect(render(DataLayout({ children: 'page' }))).toBe('page');
  });
});
