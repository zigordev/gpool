import type { Database } from '@zigordev/events';
import { asc, eq, inArray, or, sql } from 'drizzle-orm';
import { poolChanges, poolMembers, poolRequests, pools } from '../../db/schema.ts';
import { declineEverybody } from '../invitations/declining.ts';
import type { QueuedEmail, QueuePoolEmail } from '../invitations/mail.ts';
import { tellAdmins, tellPool } from './live.ts';
import { lockPerson } from './lock.ts';

export interface LeftPools {
  readonly deleted: readonly string[];
  readonly passedOn: readonly string[];
  readonly emails: readonly QueuedEmail[];
}

async function lockPoolsOf(tx: Database, userId: string) {
  const joined = tx
    .select({ id: poolMembers.poolId })
    .from(poolMembers)
    .where(eq(poolMembers.userId, userId));
  const asked = tx
    .select({ id: poolRequests.poolId })
    .from(poolRequests)
    .where(eq(poolRequests.userId, userId));
  return tx
    .select({ id: pools.id, name: pools.name })
    .from(pools)
    .where(or(inArray(pools.id, joined), inArray(pools.id, asked)))
    .orderBy(asc(pools.id))
    .for('no key update');
}

async function passOnTheAdmin(tx: Database, poolId: string): Promise<boolean> {
  const members = await tx
    .select({ id: poolMembers.id, userId: poolMembers.userId, role: poolMembers.role })
    .from(poolMembers)
    .where(eq(poolMembers.poolId, poolId))
    .orderBy(asc(poolMembers.createdAt), asc(poolMembers.id));
  const [first] = members;
  if (first === undefined || members.some(({ role }) => role === 'admin')) {
    return false;
  }
  await tx
    .update(poolMembers)
    .set({ role: 'admin', updatedAt: sql`now()` })
    .where(eq(poolMembers.id, first.id));
  await tx.insert(poolChanges).values({ poolId, kind: 'admin_passed_on', subjectId: first.userId });
  return true;
}

export async function leaveEveryPool(
  db: Database,
  userId: string,
  queue: QueuePoolEmail
): Promise<LeftPools> {
  return db.transaction(async (tx) => {
    await lockPerson(tx, userId);
    const theirs = await lockPoolsOf(tx, userId);
    const asked = await tx
      .delete(poolRequests)
      .where(eq(poolRequests.userId, userId))
      .returning({ poolId: poolRequests.poolId });
    for (const { poolId } of asked) {
      await tellAdmins(tx, 'request.gone', poolId);
    }
    const memberships = await tx
      .delete(poolMembers)
      .where(eq(poolMembers.userId, userId))
      .returning({ poolId: poolMembers.poolId });
    const joined = new Set(memberships.map(({ poolId }) => poolId));
    const deleted: string[] = [];
    const passedOn: string[] = [];
    const emails: QueuedEmail[] = [];
    for (const pool of theirs.filter(({ id }) => joined.has(id))) {
      if ((await tx.$count(poolMembers, eq(poolMembers.poolId, pool.id))) === 0) {
        emails.push(...(await declineEverybody(tx, queue, pool)));
        await tx.delete(pools).where(eq(pools.id, pool.id));
        deleted.push(pool.id);
        continue;
      }
      if (await passOnTheAdmin(tx, pool.id)) {
        passedOn.push(pool.id);
      }
      await tellPool(tx, 'member.left', pool.id);
    }
    return { deleted, passedOn, emails };
  });
}
