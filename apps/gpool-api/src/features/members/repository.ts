import type { Database } from '@zigordev/events';
import { and, eq, sql } from 'drizzle-orm';
import { poolChanges, poolMembers } from '../../db/schema.ts';
import type { QueuePoolEmail } from '../invitations/mail.ts';
import { type LeftPool, leavePool } from '../pools/leaving.ts';
import { tellPerson, tellPool } from '../pools/live.ts';
import { adminsOf, lockAsAdmin } from '../pools/membership.ts';
import { memberRows, type PoolMemberRow } from '../pools/repository.ts';
import type { PoolMember } from '../pools/schemas.ts';

type Role = PoolMember['role'];

export interface MemberKey {
  readonly poolId: string;
  readonly memberId: string;
}

export interface NewRole {
  readonly role: Role;
  readonly adminId: string;
  readonly checkAdmins: (admins: number) => void;
}

function historyOf(role: Role, adminId: string, userId: string) {
  if (role === 'admin') {
    return { kind: 'admin_named', actorId: adminId, subjectId: userId } as const;
  }
  return userId === adminId
    ? ({ kind: 'admin_stepped_down', actorId: adminId } as const)
    : ({ kind: 'admin_revoked', actorId: adminId, subjectId: userId } as const);
}

export function membersRepository(db: Database, queue: QueuePoolEmail) {
  const theMember = ({ poolId, memberId }: MemberKey) =>
    and(eq(poolMembers.id, memberId), eq(poolMembers.poolId, poolId));

  return {
    async find(key: MemberKey, userId: string): Promise<PoolMemberRow | undefined> {
      const [member] = await memberRows(db, userId).where(theMember(key));
      return member;
    },
    async setRole(key: MemberKey, { role, adminId, checkAdmins }: NewRole): Promise<void> {
      const { poolId } = key;
      await db.transaction(async (tx) => {
        await lockAsAdmin(tx, poolId, adminId);
        const [member] = await tx
          .select({ userId: poolMembers.userId, role: poolMembers.role })
          .from(poolMembers)
          .where(theMember(key));
        if (member === undefined || member.role === role) {
          return;
        }
        checkAdmins(await tx.$count(poolMembers, adminsOf(poolId)));
        await tx.update(poolMembers).set({ role, updatedAt: sql`now()` }).where(theMember(key));
        await tx.insert(poolChanges).values({ poolId, ...historyOf(role, adminId, member.userId) });
        await tellPool(tx, 'member.updated', poolId);
      });
    },
    async remove(key: MemberKey, adminId: string): Promise<boolean> {
      const { poolId } = key;
      return db.transaction(async (tx) => {
        await lockAsAdmin(tx, poolId, adminId);
        const [member] = await tx
          .delete(poolMembers)
          .where(theMember(key))
          .returning({ userId: poolMembers.userId });
        if (member === undefined) {
          return false;
        }
        await tx
          .insert(poolChanges)
          .values({ poolId, kind: 'member_removed', actorId: adminId, subjectId: member.userId });
        await tellPerson(tx, member.userId, 'pool.left', poolId);
        await tellPool(tx, 'member.left', poolId);
        return true;
      });
    },
    async leave(poolId: string, userId: string): Promise<LeftPool | undefined> {
      return leavePool(db, userId, poolId, queue);
    },
  };
}

export type MembersRepository = ReturnType<typeof membersRepository>;
