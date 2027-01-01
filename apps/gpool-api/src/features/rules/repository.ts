import { isDeepStrictEqual } from 'node:util';
import type { Database } from '@zigordev/events';
import { eq, sql } from 'drizzle-orm';
import { poolChanges, pools } from '../../db/schema.ts';
import { tellPool } from '../pools/live.ts';
import { lockAsAdmin, noPool } from '../pools/membership.ts';
import type { ScoreLater } from '../scoring/queue.ts';
import type { RoundKind } from '../seasons/formats.ts';
import { knockoutRounds } from '../seasons/knockout.ts';
import type { Rules } from './schemas.ts';

export async function rulesOf(db: Database, poolId: string): Promise<Rules> {
  const [pool] = await db.select({ rules: pools.rules }).from(pools).where(eq(pools.id, poolId));
  if (pool === undefined) {
    throw noPool(poolId);
  }
  return pool.rules;
}

export function rulesRepository(db: Database, scoreLater: ScoreLater) {
  return {
    find: async (poolId: string) => rulesOf(db, poolId),
    async knockoutOf(poolId: string): Promise<RoundKind[]> {
      return knockoutRounds(
        db,
        db.select({ id: pools.seasonId }).from(pools).where(eq(pools.id, poolId))
      );
    },
    async save(poolId: string, rules: Rules, adminId: string): Promise<boolean> {
      return db.transaction(async (tx) => {
        const { rules: before } = await lockAsAdmin(tx, poolId, adminId);
        await scoreLater.pool(tx, poolId);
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
