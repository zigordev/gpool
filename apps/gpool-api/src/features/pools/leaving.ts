import type { Database } from '@zigordev/events';
import { and, asc, eq, inArray, or, sql } from 'drizzle-orm';
import { poolChanges, poolMembers, poolRequests, pools } from '../../db/schema.ts';
import { declineEverybody } from '../invitations/declining.ts';
import { logEmails, type QueuedEmail, type QueuePoolEmail } from '../invitations/mail.ts';
import { tellAdmins, tellPerson, tellPool } from './live.ts';
import { lockPerson, lockPool } from './lock.ts';

export interface LeftPool {
  readonly poolId: string;
  readonly outcome: 'goes_on' | 'passed_on' | 'deleted';
  readonly emails: readonly QueuedEmail[];
}

interface NamedPool {
  readonly id: string;
  readonly name: string;
}

async function lockPoolsOf(tx: Database, userId: string): Promise<NamedPool[]> {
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

async function leave(
  tx: Database,
  userId: string,
  pool: NamedPool,
  queue: QueuePoolEmail
): Promise<LeftPool | undefined> {
  const poolId = pool.id;
  const gone = await tx
    .delete(poolMembers)
    .where(and(eq(poolMembers.poolId, poolId), eq(poolMembers.userId, userId)))
    .returning({ id: poolMembers.id });
  if (gone.length === 0) {
    return undefined;
  }
  await tellPerson(tx, userId, 'pool.left', poolId);
  if ((await tx.$count(poolMembers, eq(poolMembers.poolId, poolId))) === 0) {
    const emails = await declineEverybody(tx, queue, pool);
    await tx.delete(pools).where(eq(pools.id, poolId));
    return { poolId, outcome: 'deleted', emails };
  }
  await tx.insert(poolChanges).values({ poolId, kind: 'member_left', actorId: userId });
  const passedOn = await passOnTheAdmin(tx, poolId);
  await tellPool(tx, 'member.left', poolId);
  return { poolId, outcome: passedOn ? 'passed_on' : 'goes_on', emails: [] };
}

export async function leavePool(
  db: Database,
  userId: string,
  poolId: string,
  queue: QueuePoolEmail
): Promise<LeftPool | undefined> {
  return db.transaction(async (tx) => {
    await lockPerson(tx, userId);
    const pool = await lockPool(tx, eq(pools.id, poolId));
    return pool === undefined ? undefined : leave(tx, userId, pool, queue);
  });
}

export async function leaveEveryPool(
  db: Database,
  userId: string,
  queue: QueuePoolEmail
): Promise<LeftPool[]> {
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
    const left: LeftPool[] = [];
    for (const pool of theirs) {
      const one = await leave(tx, userId, pool, queue);
      if (one !== undefined) {
        left.push(one);
      }
    }
    return left;
  });
}

export function logLeaving(
  log: { readonly info: (line: object) => void },
  { poolId, outcome, emails }: LeftPool
): void {
  log.info({ event: 'pool.member_left', poolId });
  if (outcome === 'passed_on') {
    log.info({ event: 'pool.admin_passed_on', poolId });
  }
  if (outcome === 'deleted') {
    log.info({ event: 'pool.deleted', poolId });
  }
  logEmails(log, emails);
}
