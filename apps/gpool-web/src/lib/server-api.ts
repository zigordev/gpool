import { createGpoolApiClient, type GpoolApiClient } from 'gpool-api-client';
import { headers } from 'next/headers';
import { getConfig } from './config.ts';

const passedOn = ['cookie', 'cf-connecting-ip', 'x-forwarded-for'] as const;

export async function serverApi(): Promise<GpoolApiClient> {
  const visit = await headers();
  const kept = passedOn.flatMap((name) => {
    const value = visit.get(name);
    return value === null ? [] : [[name, value] as const];
  });
  return createGpoolApiClient({
    baseUrl: getConfig().API_URL,
    headers: Object.fromEntries(kept),
  });
}
