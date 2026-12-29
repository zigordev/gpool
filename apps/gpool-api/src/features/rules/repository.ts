import type { Database } from '@zigordev/events';
import { eq } from 'drizzle-orm';
import { pools } from '../../db/schema.ts';
import type { Rules } from './schemas.ts';

export function rulesRepository(db: Database) {
  return {
    async find(poolId: string): Promise<Rules | undefined> {
      const [pool] = await db
        .select({ rules: pools.rules })
        .from(pools)
        .where(eq(pools.id, poolId));
      return pool?.rules;
    },
  };
}

export type RulesRepository = ReturnType<typeof rulesRepository>;
