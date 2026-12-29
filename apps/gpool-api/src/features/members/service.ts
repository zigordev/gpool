import { conflict, notFound } from '@zigordev/api';
import type { LeftPool } from '../pools/leaving.ts';
import { noPool } from '../pools/membership.ts';
import type { PoolMember } from '../pools/schemas.ts';
import { toMember } from '../pools/service.ts';
import type { MemberKey, MembersRepository } from './repository.ts';
import { mostAdmins } from './schemas.ts';

function noMember(memberId: string): Error {
  return notFound('pool_member.not_found', 'Nobody in this pool has this id.', { memberId });
}

function checkAdmins(role: PoolMember['role'], admins: number): void {
  if (role === 'admin' && admins >= mostAdmins) {
    throw conflict('pool.too_many_admins', `A pool has ${mostAdmins} admins at most.`, {
      most: mostAdmins,
    });
  }
  if (role === 'member' && admins === 1) {
    throw conflict('pool.last_admin', 'A pool keeps at least one admin.');
  }
}

export function membersService(repository: MembersRepository) {
  async function get(key: MemberKey, userId: string): Promise<PoolMember> {
    const row = await repository.find(key, userId);
    if (row === undefined) {
      throw noMember(key.memberId);
    }
    return toMember(row);
  }

  return {
    get,
    async setRole(key: MemberKey, role: PoolMember['role'], adminId: string): Promise<PoolMember> {
      await repository.setRole(key, {
        role,
        adminId,
        checkAdmins: (admins) => checkAdmins(role, admins),
      });
      return get(key, adminId);
    },
    async remove(key: MemberKey, userId: string): Promise<LeftPool | undefined> {
      const { you } = await get(key, userId);
      if (!you) {
        if (!(await repository.remove(key, userId))) {
          throw noMember(key.memberId);
        }
        return undefined;
      }
      const left = await repository.leave(key.poolId, userId);
      if (left === undefined) {
        throw noPool(key.poolId);
      }
      return left;
    },
  };
}

export type MembersService = ReturnType<typeof membersService>;
