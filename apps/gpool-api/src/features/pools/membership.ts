import { forbidden, notFound } from '@zigordev/api';
import { userOf } from '@zigordev/auth/fastify';
import type { Database } from '@zigordev/events';
import { and, eq, type SQL, type SQLWrapper } from 'drizzle-orm';
import type { FastifyRequest, preHandlerAsyncHookHandler } from 'fastify';
import { poolMembers, pools } from '../../db/schema.ts';
import { lockPool } from './lock.ts';
import type { PoolParams } from './schemas.ts';

export function noPool(poolId: string): Error {
  return notFound('pool.not_found', 'No pool of yours has this id.', { poolId });
}

export function noMember(memberId: string): Error {
  return notFound('pool_member.not_found', 'Nobody in this pool has this id.', { memberId });
}

export function adminsOf(poolId: string | SQLWrapper): SQL | undefined {
  return and(eq(poolMembers.poolId, poolId), eq(poolMembers.role, 'admin'));
}

export interface Membership {
  readonly poolId: string;
  readonly userId: string;
}

export interface MemberKey {
  readonly poolId: string;
  readonly memberId: string;
}

export function theMember({ poolId, memberId }: MemberKey): SQL | undefined {
  return and(eq(poolMembers.id, memberId), eq(poolMembers.poolId, poolId));
}

function poolIn(request: FastifyRequest): string {
  return (request.params as PoolParams).poolId;
}

export function membershipOf(request: FastifyRequest, { poolId }: PoolParams): Membership {
  return { poolId, userId: userOf(request).id };
}

async function roleIn(db: Database, poolId: string, userId: string) {
  const [membership] = await db
    .select({ role: poolMembers.role })
    .from(poolMembers)
    .where(and(eq(poolMembers.poolId, poolId), eq(poolMembers.userId, userId)));
  if (membership === undefined) {
    throw noPool(poolId);
  }
  return membership.role;
}

async function checkAdmin(db: Database, poolId: string, userId: string): Promise<void> {
  if ((await roleIn(db, poolId, userId)) !== 'admin') {
    throw forbidden('Only an admin of this pool may do this.');
  }
}

export async function lockAsAdmin(tx: Database, poolId: string, adminId: string) {
  const pool = await lockPool(tx, eq(pools.id, poolId));
  if (pool === undefined) {
    throw noPool(poolId);
  }
  await checkAdmin(tx, poolId, adminId);
  return pool;
}

function membershipRows(db: Database, poolId: string, userId: string) {
  return db
    .select({ id: poolMembers.id })
    .from(poolMembers)
    .where(and(eq(poolMembers.poolId, poolId), eq(poolMembers.userId, userId)));
}

export async function membershipIn(db: Database, poolId: string, userId: string) {
  const [membership] = await membershipRows(db, poolId, userId);
  if (membership === undefined) {
    throw noPool(poolId);
  }
  return membership;
}

export async function holdMembership(tx: Database, poolId: string, userId: string) {
  const [membership] = await membershipRows(tx, poolId, userId).for('key share');
  if (membership === undefined) {
    throw noPool(poolId);
  }
  return membership;
}

export function onlyMembers(db: Database): preHandlerAsyncHookHandler {
  return async (request) => {
    await roleIn(db, poolIn(request), userOf(request).id);
  };
}

export function onlyAdmins(db: Database): preHandlerAsyncHookHandler {
  return async (request) => {
    await checkAdmin(db, poolIn(request), userOf(request).id);
  };
}
