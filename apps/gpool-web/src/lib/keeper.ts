import { notFound } from 'next/navigation';
import { cache } from 'react';
import { requireUser } from './auth.ts';
import { getLogger } from './logger.ts';
import { serverApi } from './server-api.ts';

export interface Keeper {
  readonly missingResults: number;
}

const keeperNow = cache(async (): Promise<Keeper | undefined> => {
  const { data, response } = await (await serverApi()).GET('/api/v1/me');
  if (data === undefined) {
    throw new Error(`the API answered ${response.status} for the account`);
  }
  return data.keeper ? data : undefined;
});

export async function signedInKeeper(): Promise<Keeper | undefined> {
  try {
    return await keeperNow();
  } catch (error) {
    getLogger().warn({ event: 'api.unreachable', error });
    return undefined;
  }
}

export async function requireKeeper(returnTo: string): Promise<void> {
  await requireUser(returnTo);
  if ((await keeperNow()) === undefined) {
    notFound();
  }
}
