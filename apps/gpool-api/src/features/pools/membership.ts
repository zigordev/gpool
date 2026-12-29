import { notFound } from '@zigordev/api';
import { userOf } from '@zigordev/auth/fastify';
import type { Database } from '@zigordev/events';
import { and, eq } from 'drizzle-orm';
import type { preHandlerAsyncHookHandler } from 'fastify';
import { poolMembers } from '../../db/schema.ts';
import type { PoolParams } from './schemas.ts';

export function noPool(poolId: string): Error {
  return notFound('pool.not_found', 'No pool of yours has this id.', { poolId });
}

export function onlyMembers(db: Database): preHandlerAsyncHookHandler {
  return async (request) => {
    const { poolId } = request.params as PoolParams;
    const person = userOf(request);
    const memberships = await db.$count(
      poolMembers,
      and(eq(poolMembers.poolId, poolId), eq(poolMembers.userId, person.id))
    );
    if (memberships === 0) {
      throw noPool(poolId);
    }
  };
}
