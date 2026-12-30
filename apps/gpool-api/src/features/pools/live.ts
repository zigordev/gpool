import type { Database } from '@zigordev/events';
import { notifyChange, type SqlExecutor } from '@zigordev/live/server';
import { eq } from 'drizzle-orm';
import { poolMembers, pools } from '../../db/schema.ts';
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
  | 'picks.updated'
  | 'standings.updated';

export function personChannel(userId: string): string {
  return `person:${userId}`;
}

export function poolChannel(poolId: string): string {
  return `pool:${poolId}`;
}

export async function followedBy(db: Database, userId: string) {
  return db
    .select({ poolId: pools.id, seasonId: pools.seasonId })
    .from(poolMembers)
    .innerJoin(pools, eq(pools.id, poolMembers.poolId))
    .where(eq(poolMembers.userId, userId));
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
