import * as z from 'zod';
import type { pools } from '../../db/schema.ts';

export const picksLockSchema = z.discriminatedUnion('at', [
  z.strictObject({ at: z.enum(['kick_off', 'round_start']) }),
  z.strictObject({ at: z.literal('date'), date: z.iso.datetime() }),
]);

export type PicksLock = z.output<typeof picksLockSchema>;

export type LockColumns = Pick<typeof pools.$inferSelect, 'picksLock' | 'picksLockAt'>;

export function toPicksLock({ picksLock, picksLockAt }: LockColumns): PicksLock {
  return picksLock === 'date'
    ? { at: picksLock, date: (picksLockAt as Date).toISOString() }
    : { at: picksLock };
}

export function lockColumns(lock: PicksLock): LockColumns {
  return { picksLock: lock.at, picksLockAt: lock.at === 'date' ? new Date(lock.date) : null };
}
