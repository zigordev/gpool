import { createGpoolApiClient, type GpoolApiClient } from 'gpool-api-client';
import { headers } from 'next/headers';
import { getConfig } from './config.ts';

export async function serverApi(): Promise<GpoolApiClient> {
  const cookie = (await headers()).get('cookie');
  return createGpoolApiClient({
    baseUrl: getConfig().API_URL,
    ...(cookie === null ? {} : { headers: { cookie } }),
  });
}
