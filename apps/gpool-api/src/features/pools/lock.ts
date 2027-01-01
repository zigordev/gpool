import { unauthorized } from '@zigordev/api';
import type { Database } from '@zigordev/events';
import { eq, type SQL } from 'drizzle-orm';
import { pools, users } from '../../db/schema.ts';

export async function lockPerson(tx: Database, userId: string): Promise<void> {
  const [person] = await tx
    .select({ id: users.id })
    .from(users)
    .where(eq(users.id, userId))
    .for('no key update');
  if (person === undefined) {
    throw unauthorized();
  }
}

export async function lockPool(tx: Database, which: SQL) {
  const [pool] = await tx
    .select({
      id: pools.id,
      shortId: pools.shortId,
      name: pools.name,
      seasonId: pools.seasonId,
      joining: pools.joining,
      memberLimit: pools.memberLimit,
      picksLock: pools.picksLock,
      picksLockAt: pools.picksLockAt,
      note: pools.note,
      rules: pools.rules,
    })
    .from(pools)
    .where(which)
    .for('no key update');
  return pool;
}

export type LockedPool = NonNullable<Awaited<ReturnType<typeof lockPool>>>;
