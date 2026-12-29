import { afterCursor, keysetOrder } from '@zigordev/api';
import type { AuthUser } from '@zigordev/auth';
import type { Language } from '@zigordev/email';
import type { Database } from '@zigordev/events';
import { and, asc, eq, type SQL, sql } from 'drizzle-orm';
import {
  competitions,
  emailSettings,
  poolChanges,
  poolMembers,
  poolRequests,
  pools,
  seasons,
  users,
} from '../../db/schema.ts';
import { rememberLanguage } from '../account/email-settings.ts';
import { tellAdmins, tellPerson, tellPool } from '../pools/live.ts';
import { lockPool } from '../pools/lock.ts';
import { type Listing, poolsOf, seasonColumns } from '../pools/repository.ts';
import type { QueuedEmail, QueuePoolEmail } from './mail.ts';
import type { Invitation } from './schemas.ts';

export type Person = Pick<AuthUser, 'id' | 'name'>;

type Standing = Invitation['standing'];

export interface Room {
  readonly people: number;
  readonly poolsOfPerson: number;
}

export interface Acceptance {
  readonly poolId: string;
  readonly standing: Exclude<Standing, 'new'>;
  readonly news: boolean;
  readonly emails: readonly QueuedEmail[];
}

export interface Joining {
  readonly language: Language;
  readonly checkRoom: (room: Room) => void;
}

const shownAdmins = 3;

const reader = {
  id: users.id,
  name: users.name,
  email: users.email,
  language: sql<Language>`coalesce(${emailSettings.language}, 'en')`,
} as const;

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

async function standingOf(db: Database, poolId: string, userId: string): Promise<Standing> {
  const membership = and(eq(poolMembers.poolId, poolId), eq(poolMembers.userId, userId));
  if ((await db.$count(poolMembers, membership)) > 0) {
    return 'member';
  }
  const request = and(eq(poolRequests.poolId, poolId), eq(poolRequests.userId, userId));
  return (await db.$count(poolRequests, request)) > 0 ? 'asked' : 'new';
}

async function peopleIn(db: Database, poolId: string): Promise<number> {
  const members = await db.$count(poolMembers, eq(poolMembers.poolId, poolId));
  return members + (await db.$count(poolRequests, eq(poolRequests.poolId, poolId)));
}

export function invitationsRepository(db: Database, queue: QueuePoolEmail) {
  async function takeRequest(tx: Database, poolId: string, requestId: string) {
    const [request] = await tx
      .delete(poolRequests)
      .where(and(eq(poolRequests.id, requestId), eq(poolRequests.poolId, poolId)))
      .returning({ userId: poolRequests.userId });
    if (request === undefined) {
      return undefined;
    }
    const [asker] = await tx
      .select(reader)
      .from(users)
      .leftJoin(emailSettings, eq(emailSettings.userId, users.id))
      .where(eq(users.id, request.userId));
    return asker;
  }

  async function askTheAdmins(
    tx: Database,
    pool: { readonly id: string; readonly name: string; readonly shortId: string },
    asker: Person
  ): Promise<QueuedEmail[]> {
    const admins = await tx
      .select(reader)
      .from(poolMembers)
      .innerJoin(users, eq(users.id, poolMembers.userId))
      .leftJoin(emailSettings, eq(emailSettings.userId, users.id))
      .where(and(eq(poolMembers.poolId, pool.id), eq(poolMembers.role, 'admin')))
      .orderBy(asc(poolMembers.createdAt));
    const queued: QueuedEmail[] = [];
    for (const admin of admins) {
      queued.push(
        await queue(tx, {
          kind: 'join-request',
          to: admin,
          key: `join-request/${pool.id}/${asker.id}/${admin.id}/${today()}`,
          names: { name: asker.name, pool: pool.name },
          path: `/p/${pool.shortId}/members`,
        })
      );
    }
    return queued;
  }

  async function find(which: SQL) {
    const [pool] = await db
      .select({
        id: pools.id,
        shortId: pools.shortId,
        name: pools.name,
        joining: pools.joining,
        ...seasonColumns,
      })
      .from(pools)
      .innerJoin(seasons, eq(seasons.id, pools.seasonId))
      .innerJoin(competitions, eq(competitions.id, seasons.competitionId))
      .where(which);
    if (pool === undefined) {
      return undefined;
    }
    const [memberCount, people, admins] = await Promise.all([
      db.$count(poolMembers, eq(poolMembers.poolId, pool.id)),
      peopleIn(db, pool.id),
      db
        .select({ name: users.name })
        .from(poolMembers)
        .innerJoin(users, eq(users.id, poolMembers.userId))
        .where(and(eq(poolMembers.poolId, pool.id), eq(poolMembers.role, 'admin')))
        .orderBy(asc(poolMembers.createdAt), asc(poolMembers.id))
        .limit(shownAdmins),
    ]);
    return { ...pool, memberCount, people, admins: admins.map(({ name }) => name) };
  }

  return {
    async findByCode(code: string) {
      return find(eq(pools.inviteCode, code));
    },
    async findById(poolId: string) {
      return find(eq(pools.id, poolId));
    },
    async standing(poolId: string, userId: string): Promise<Standing> {
      return standingOf(db, poolId, userId);
    },
    async accept(
      code: string,
      person: Person,
      { language, checkRoom }: Joining
    ): Promise<Acceptance | undefined> {
      return db.transaction(async (tx) => {
        const pool = await lockPool(tx, eq(pools.inviteCode, code));
        if (pool === undefined) {
          return undefined;
        }
        const poolId = pool.id;
        const standing = await standingOf(tx, poolId, person.id);
        if (standing === 'member' || (standing === 'asked' && pool.joining !== 'at_once')) {
          return { poolId, standing, news: false, emails: [] };
        }
        const own = standing === 'asked' ? 1 : 0;
        checkRoom({
          people: (await peopleIn(tx, poolId)) - own,
          poolsOfPerson: (await poolsOf(tx, person.id)) - own,
        });
        await rememberLanguage(tx, person.id, language);
        if (pool.joining === 'after_approval') {
          await tx.insert(poolRequests).values({ poolId, userId: person.id });
          await tellAdmins(tx, 'request.created', poolId);
          const emails = await askTheAdmins(tx, pool, person);
          return { poolId, standing: 'asked', news: true, emails };
        }
        await tx
          .delete(poolRequests)
          .where(and(eq(poolRequests.poolId, poolId), eq(poolRequests.userId, person.id)));
        await tx.insert(poolMembers).values({ poolId, userId: person.id, role: 'member' });
        await tx.insert(poolChanges).values({ poolId, kind: 'member_joined', actorId: person.id });
        await tellPool(tx, 'member.joined', poolId);
        await tellPerson(tx, person.id, 'pool.joined', poolId);
        return { poolId, standing: 'member', news: true, emails: [] };
      });
    },
    async requests(poolId: string, { direction, after, limit }: Listing) {
      const columns = [poolRequests.createdAt, poolRequests.id] as const;
      return db
        .select({ id: poolRequests.id, name: users.name, createdAt: poolRequests.createdAt })
        .from(poolRequests)
        .innerJoin(users, eq(users.id, poolRequests.userId))
        .where(and(eq(poolRequests.poolId, poolId), afterCursor(columns, direction, after)))
        .orderBy(...keysetOrder(columns, direction))
        .limit(limit + 1);
    },
    async letIn(poolId: string, requestId: string, admin: Person) {
      return db.transaction(async (tx) => {
        const pool = await lockPool(tx, eq(pools.id, poolId));
        const asker = await takeRequest(tx, poolId, requestId);
        if (pool === undefined || asker === undefined) {
          return undefined;
        }
        const [member] = await tx
          .insert(poolMembers)
          .values({ poolId, userId: asker.id, role: 'member' })
          .returning({
            id: poolMembers.id,
            role: poolMembers.role,
            joinedAt: poolMembers.createdAt,
          });
        await tx.insert(poolChanges).values({
          poolId,
          kind: 'member_let_in',
          actorId: admin.id,
          subjectId: asker.id,
        });
        await tellPool(tx, 'member.joined', poolId);
        await tellPerson(tx, asker.id, 'pool.joined', poolId);
        const email = await queue(tx, {
          kind: 'let-in',
          to: asker,
          key: `let-in/${requestId}`,
          names: { name: admin.name, pool: pool.name },
          path: `/p/${pool.shortId}`,
        });
        return member === undefined ? undefined : { ...member, name: asker.name, email };
      });
    },
    async decline(poolId: string, requestId: string): Promise<QueuedEmail | undefined> {
      return db.transaction(async (tx) => {
        const pool = await lockPool(tx, eq(pools.id, poolId));
        const asker = await takeRequest(tx, poolId, requestId);
        if (pool === undefined || asker === undefined) {
          return undefined;
        }
        await tellAdmins(tx, 'request.gone', poolId);
        await tellPerson(tx, asker.id, 'pool.declined', poolId);
        return queue(tx, {
          kind: 'declined',
          to: asker,
          key: `declined/${requestId}`,
          names: { pool: pool.name },
        });
      });
    },
  };
}

export type InvitationsRepository = ReturnType<typeof invitationsRepository>;
export type InvitationRow = NonNullable<Awaited<ReturnType<InvitationsRepository['findByCode']>>>;
export type PoolRequestRow = Awaited<ReturnType<InvitationsRepository['requests']>>[number];
