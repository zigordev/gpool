import type { Database } from '@zigordev/events';
import type { SQL } from 'drizzle-orm';
import { pools } from '../../db/schema.ts';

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
