import { notFound } from 'next/navigation';
import { getLogger } from './logger.ts';
import type { SeasonDetail, SeasonsPage, TeamDetail } from './seasons.ts';
import { serverApi } from './server-api.ts';

interface Answer<Data> {
  readonly data?: Data | undefined;
  readonly response: Response;
}

function found<Data>({ data, response }: Answer<Data>, what: string): Data {
  if (response.status === 404 || response.status === 400) {
    notFound();
  }
  if (data === undefined) {
    throw new Error(`the API answered ${response.status} for ${what}`);
  }
  return data;
}

export async function seasonsPage(cursor: string | undefined): Promise<SeasonsPage | undefined> {
  try {
    const { data } = await (await serverApi()).GET('/api/v1/seasons', {
      params: { query: cursor === undefined ? {} : { cursor } },
    });
    return data;
  } catch (error) {
    getLogger().warn({ event: 'api.unreachable', error });
    return undefined;
  }
}

export async function seasonOf(seasonId: string): Promise<SeasonDetail> {
  const api = await serverApi();
  const path = { seasonId };
  return found(await api.GET('/api/v1/seasons/{seasonId}', { params: { path } }), 'a season');
}

export interface TeamOfSeason {
  readonly season: SeasonDetail;
  readonly team: TeamDetail;
}

export async function teamOf(seasonId: string, teamId: string): Promise<TeamOfSeason> {
  const api = await serverApi();
  const path = { teamId };
  const [season, answer] = await Promise.all([
    seasonOf(seasonId),
    api.GET('/api/v1/teams/{teamId}', { params: { path } }),
  ]);
  const team = found(answer, 'a team');
  if (team.seasonId !== season.id) {
    notFound();
  }
  return { season, team };
}
