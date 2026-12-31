import { visitorHeaders } from '@zigordev/auth/next';
import { createGpoolApiClient, type GpoolApiClient } from 'gpool-api-client';
import { headers } from 'next/headers';
import { getConfig } from './config.ts';

export async function serverApi(): Promise<GpoolApiClient> {
  return createGpoolApiClient({
    baseUrl: getConfig().API_URL,
    headers: visitorHeaders(await headers()),
  });
}
