import { notFound } from 'next/navigation';
import { cache } from 'react';
import { requireUser } from './auth.ts';
import { getLogger } from './logger.ts';
import { serverApi } from './server-api.ts';

const isKeeper = cache(async (): Promise<boolean> => {
  const { data, response } = await (await serverApi()).GET('/api/v1/me');
  if (data === undefined) {
    throw new Error(`the API answered ${response.status} for the account`);
  }
  return data.keeper;
});

export async function signedInKeeper(): Promise<boolean> {
  try {
    return await isKeeper();
  } catch (error) {
    getLogger().warn({ event: 'api.unreachable', error });
    return false;
  }
}

export async function requireKeeper(returnTo: string): Promise<void> {
  await requireUser(returnTo);
  if (!(await isKeeper())) {
    notFound();
  }
}
