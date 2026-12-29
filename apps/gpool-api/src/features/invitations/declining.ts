import type { Database } from '@zigordev/events';
import { eq } from 'drizzle-orm';
import { emailSettings, poolRequests, users } from '../../db/schema.ts';
import { tellPerson } from '../pools/live.ts';
import { type QueuedEmail, type QueuePoolEmail, type Reader, readerColumns } from './mail.ts';

interface NamedPool {
  readonly id: string;
  readonly name: string;
}

interface Asker extends Reader {
  readonly id: string;
  readonly requestId: string;
}

export async function sayNo(
  tx: Database,
  queue: QueuePoolEmail,
  pool: NamedPool,
  asker: Asker
): Promise<QueuedEmail> {
  await tellPerson(tx, asker.id, 'pool.declined', pool.id);
  return queue(tx, {
    kind: 'declined',
    to: asker,
    key: `declined/${asker.requestId}`,
    names: { pool: pool.name },
  });
}

export async function declineEverybody(
  tx: Database,
  queue: QueuePoolEmail,
  pool: NamedPool
): Promise<QueuedEmail[]> {
  const askers = await tx
    .select({ ...readerColumns, requestId: poolRequests.id })
    .from(poolRequests)
    .innerJoin(users, eq(users.id, poolRequests.userId))
    .leftJoin(emailSettings, eq(emailSettings.userId, users.id))
    .where(eq(poolRequests.poolId, pool.id));
  const queued: QueuedEmail[] = [];
  for (const asker of askers) {
    queued.push(await sayNo(tx, queue, pool, asker));
  }
  return queued;
}
