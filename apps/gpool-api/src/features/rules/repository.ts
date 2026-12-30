import { isDeepStrictEqual } from 'node:util';
import type { Database } from '@zigordev/events';
import { eq, sql } from 'drizzle-orm';
import { poolChanges, pools } from '../../db/schema.ts';
import { tellPool } from '../pools/live.ts';
import { lockAsAdmin } from '../pools/membership.ts';
import type { ScorePoolLater } from '../scoring/queue.ts';
import type { Rules } from './schemas.ts';

export function rulesRepository(db: Database, scorePoolLater: ScorePoolLater) {
  return {
    async find(poolId: string): Promise<Rules | undefined> {
      const [pool] = await db
        .select({ rules: pools.rules })
        .from(pools)
        .where(eq(pools.id, poolId));
      return pool?.rules;
    },
    async save(poolId: string, rules: Rules, adminId: string): Promise<boolean> {
      return db.transaction(async (tx) => {
        const { rules: before } = await lockAsAdmin(tx, poolId, adminId);
        await scorePoolLater(tx, poolId);
        if (isDeepStrictEqual(before, rules)) {
          return false;
        }
        await tx.update(pools).set({ rules, updatedAt: sql`now()` }).where(eq(pools.id, poolId));
        await tx.insert(poolChanges).values({
          poolId,
          kind: 'rules_changed',
          actorId: adminId,
          rules: { before, after: rules },
        });
        await tellPool(tx, 'pool.updated', poolId);
        return true;
      });
    },
  };
}

export type RulesRepository = ReturnType<typeof rulesRepository>;
