import type { Database } from '@zigordev/events';
import { eq } from 'drizzle-orm';
import { seasons } from '../../db/schema.ts';

export async function lockSeason(tx: Database, seasonId: string): Promise<boolean> {
  const locked = await tx
    .select({ id: seasons.id })
    .from(seasons)
    .where(eq(seasons.id, seasonId))
    .for('no key update');
  return locked.length > 0;
}
