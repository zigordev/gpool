import type { Database } from '@zigordev/events';
import { eq, type SQL } from 'drizzle-orm';
import { pools, users } from '../../db/schema.ts';

export async function lockPerson(tx: Database, userId: string): Promise<void> {
  await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for('no key update');
}

export async function lockPool(tx: Database, which: SQL) {
  const [pool] = await tx
    .select({
      id: pools.id,
      shortId: pools.shortId,
      name: pools.name,
      joining: pools.joining,
    })
    .from(pools)
    .where(which)
    .for('no key update');
  return pool;
}
