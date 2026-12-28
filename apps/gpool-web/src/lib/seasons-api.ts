import { notFound } from 'next/navigation';
import { getLogger } from './logger.ts';
import type { SeasonDetail, SeasonsPage } from './seasons.ts';
import { serverApi } from './server-api.ts';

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
  const { data, response } = await (await serverApi()).GET('/api/v1/seasons/{seasonId}', {
    params: { path: { seasonId } },
  });
  if (response.status === 404 || response.status === 400) {
    notFound();
  }
  if (data === undefined) {
    throw new Error(`the API answered ${response.status} for a season`);
  }
  return data;
}
