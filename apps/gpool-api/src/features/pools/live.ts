import type { Database } from '@zigordev/events';
import { notifyChange, type SqlExecutor } from '@zigordev/live/server';
import { eq } from 'drizzle-orm';
import { poolMembers } from '../../db/schema.ts';
import { adminsOf } from './membership.ts';

export type PoolNews =
  | 'pool.created'
  | 'pool.updated'
  | 'pool.joined'
  | 'pool.left'
  | 'pool.declined'
  | 'member.joined'
  | 'member.updated'
  | 'member.left'
  | 'request.created'
  | 'request.gone'
  | 'standings.updated';

export function personChannel(userId: string): string {
  return `person:${userId}`;
}

function poolChannel(poolId: string): string {
  return `pool:${poolId}`;
}

export async function poolChannelsOf(db: Database, userId: string): Promise<string[]> {
  const memberships = await db
    .select({ poolId: poolMembers.poolId })
    .from(poolMembers)
    .where(eq(poolMembers.userId, userId));
  return memberships.map(({ poolId }) => poolChannel(poolId));
}

export async function tellPerson(
  tx: SqlExecutor,
  userId: string,
  type: PoolNews,
  poolId: string
): Promise<void> {
  await notifyChange(tx, { channel: personChannel(userId), type, id: poolId });
}

export async function tellPool(tx: SqlExecutor, type: PoolNews, poolId: string): Promise<void> {
  await notifyChange(tx, { channel: poolChannel(poolId), type, id: poolId });
}

export async function tellAdmins(tx: Database, type: PoolNews, poolId: string): Promise<void> {
  const admins = await tx
    .select({ userId: poolMembers.userId })
    .from(poolMembers)
    .where(adminsOf(poolId));
  for (const { userId } of admins) {
    await tellPerson(tx, userId, type, poolId);
  }
}
