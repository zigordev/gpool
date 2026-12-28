import { notFound } from 'next/navigation';
import { getLogger } from './logger.ts';
import type {
  MatchDetail,
  Player,
  RoundDetail,
  SeasonDetail,
  SeasonsPage,
  TeamDetail,
} from './seasons.ts';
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

async function withSeason<Part extends { readonly seasonId: string }>(
  seasonId: string,
  part: Promise<Part>
): Promise<readonly [SeasonDetail, Part]> {
  const [season, its] = await Promise.all([seasonOf(seasonId), part]);
  if (its.seasonId !== season.id) {
    notFound();
  }
  return [season, its];
}

async function teamAnswer(teamId: string): Promise<TeamDetail> {
  const api = await serverApi();
  const path = { teamId };
  return found(await api.GET('/api/v1/teams/{teamId}', { params: { path } }), 'a team');
}

async function roundAnswer(roundId: string): Promise<RoundDetail> {
  const api = await serverApi();
  const path = { roundId };
  return found(await api.GET('/api/v1/rounds/{roundId}', { params: { path } }), 'a round');
}

async function matchAnswer(matchId: string): Promise<MatchDetail> {
  const api = await serverApi();
  const path = { matchId };
  return found(await api.GET('/api/v1/matches/{matchId}', { params: { path } }), 'a match');
}

export interface TeamOfSeason {
  readonly season: SeasonDetail;
  readonly team: TeamDetail;
}

export async function teamOf(seasonId: string, teamId: string): Promise<TeamOfSeason> {
  const [season, team] = await withSeason(seasonId, teamAnswer(teamId));
  return { season, team };
}

export interface RoundOfSeason {
  readonly season: SeasonDetail;
  readonly round: RoundDetail;
}

export async function roundOf(seasonId: string, roundId: string): Promise<RoundOfSeason> {
  const [season, round] = await withSeason(seasonId, roundAnswer(roundId));
  return { season, round };
}

export interface MatchOfSeason {
  readonly season: SeasonDetail;
  readonly match: MatchDetail;
}

export async function matchOf(seasonId: string, matchId: string): Promise<MatchOfSeason> {
  const [season, match] = await withSeason(seasonId, matchAnswer(matchId));
  return { season, match };
}

export async function playersOf(teamId: string): Promise<Player[]> {
  return (await teamAnswer(teamId)).players;
}
