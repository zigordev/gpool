import { createServer, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { testLocale } from '../../../../test/locale.ts';
import {
  euro,
  league,
  listed,
  pedri,
  raya,
  simon,
  spain,
  squadOfSpain,
} from '../../../../test/seasons.ts';
import { asHtml, textsIn } from '../../../../test/texts.ts';
import { messagesOf } from '../../../i18n/messages.ts';
import { type SeasonDetail, type TeamDetail, teamPath } from '../../../lib/seasons.ts';

const keeper = vi.hoisted(() => ({ requireKeeper: vi.fn(async (_returnTo: string) => {}) }));
const log = vi.hoisted(() => ({ warn: vi.fn() }));

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ cookie: 'gpool.session_token=abc' }),
}));
vi.mock('../../../lib/keeper.ts', () => keeper);
vi.mock('../../../lib/logger.ts', () => ({ getLogger: () => log }));
vi.mock('../../../lib/config.ts', () => ({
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

  it('is for the keeper, and says which season still lacks teams', async () => {
    answer = (response) => json(response, 200, { items: [listed(euro), listed(league)] });

    const html = await list();

    expect(keeper.requireKeeper).toHaveBeenCalledWith('/data');
    expect(seen).toEqual([{ path: '/api/v1/seasons', cookie: 'gpool.session_token=abc' }]);
    expect(linksIn(html)).toEqual(['/data/new', `/data/${euro.id}`, `/data/${league.id}`]);
    expect(textOf(html)).toContain(
      'European Championship 2028 16 teams and 32 matches 2 of 16 teams'
    );
    expect(textOf(html)).toContain('First Division 2028-29 2 teams and 2 matches All teams');
  });

  it('calls the competitions by their Spanish names in Spanish', async () => {
    testLocale.current = 'es';
    answer = (response) => json(response, 200, { items: [listed(euro)] });

    const html = await list();

    expect(textOf(html)).toContain('Eurocopa 2028 16 equipos y 32 partidos 2 de 16 equipos');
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
  async function one(season: SeasonDetail = euro) {
    answer = (response) => json(response, 200, season);
    const { default: SeasonPage } = await import('./[seasonId]/page.tsx');
    return render(await SeasonPage({ params: Promise.resolve({ seasonId: season.id }) }));
  }

  it('shows its teams by group, with their other name, and its rounds with their matches', async () => {
    const html = await one();
    const text = textOf(html);

    expect(keeper.requireKeeper).toHaveBeenCalledWith(`/data/${euro.id}`);
    expect(html).toContain('<h1 class="ds-page-header__title">European Championship 2028</h1>');
    expect(text).toContain('Teams 2 of 16 Matches 32');
    expect(text).toContain(
      'Group A 2 of 4 Spain España 3 players Portugal No players yet Group B 0 of 4 No team yet'
    );
    expect(text).toContain('Matchday 3 8 matches Quarter-finals 4 matches');
    expect(text).toContain('Final 1 match');
    expect(linksIn(html)).toEqual([
      '/data',
      `/data/${euro.id}/edit`,
      `/data/${euro.id}/teams/new`,
      teamPath(euro.id, spain.id),
      teamPath(euro.id, euro.teams[1]?.id ?? ''),
      `/data/new?from=${euro.id}`,
    ]);
  });

  it('shows a league as one table without a name, and a team that lost its group', async () => {
    const html = await one(league);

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
