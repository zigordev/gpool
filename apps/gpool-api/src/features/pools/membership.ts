import { forbidden, notFound } from '@zigordev/api';
import { userOf } from '@zigordev/auth/fastify';
import type { Database } from '@zigordev/events';
import { and, eq } from 'drizzle-orm';
import type { FastifyRequest, preHandlerAsyncHookHandler } from 'fastify';
import { poolMembers } from '../../db/schema.ts';
import type { PoolParams } from './schemas.ts';

export function noPool(poolId: string): Error {
  return notFound('pool.not_found', 'No pool of yours has this id.', { poolId });
}

async function roleOf(db: Database, request: FastifyRequest) {
  const { poolId } = request.params as PoolParams;
  const [membership] = await db
    .select({ role: poolMembers.role })
    .from(poolMembers)
    .where(and(eq(poolMembers.poolId, poolId), eq(poolMembers.userId, userOf(request).id)));
  if (membership === undefined) {
    throw noPool(poolId);
  }
  return membership.role;
}

export function onlyMembers(db: Database): preHandlerAsyncHookHandler {
  return async (request) => {
    await roleOf(db, request);
  };
}

export function onlyAdmins(db: Database): preHandlerAsyncHookHandler {
  return async (request) => {
    if ((await roleOf(db, request)) !== 'admin') {
      throw forbidden('Only an admin of this pool may do this.');
    }
  };
}
