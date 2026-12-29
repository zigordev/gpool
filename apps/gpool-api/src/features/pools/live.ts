import { notifyChange, type SqlExecutor } from '@zigordev/live/server';

export type PoolNews = 'pool.created';

export function personChannel(userId: string): string {
  return `person:${userId}`;
}

export async function tellPerson(
  tx: SqlExecutor,
  userId: string,
  type: PoolNews,
  poolId: string
): Promise<void> {
  await notifyChange(tx, { channel: personChannel(userId), type, id: poolId });
}
