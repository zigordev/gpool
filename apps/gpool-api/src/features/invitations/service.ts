import { conflict, notFound, type Page } from '@zigordev/api';
import type { Language } from '@zigordev/email';
import type { PoolMember } from '../pools/schemas.ts';
import { checkPools, type ListQuery, pageFrom, seasonOf } from '../pools/service.ts';
import type { QueuedEmail } from './mail.ts';
import type {
  Acceptance,
  InvitationRow,
  InvitationsRepository,
  Person,
  PoolRequestRow,
  Room,
} from './repository.ts';
import type { Invitation, PoolRequest } from './schemas.ts';

export interface AcceptedInvitation {
  readonly invitation: Invitation;
  readonly acceptance: Acceptance;
}

export interface LetIn {
  readonly member: PoolMember;
  readonly email: QueuedEmail;
}

function noInvitation(): Error {
  return notFound('invitation.not_found', 'No pool has this invite code now.');
}

function noRequest(requestId: string): Error {
  return notFound('pool_request.not_found', 'This request to join is not open any more.', {
    requestId,
  });
}

function checkRoom({ people, memberLimit, poolsOfPerson }: Room): void {
  if (people >= memberLimit) {
    throw conflict('pool.full', `This pool takes ${memberLimit} people at most.`, {
      most: memberLimit,
    });
  }
  checkPools(poolsOfPerson);
}

function toRequest(row: PoolRequestRow): PoolRequest {
  return { ...row, createdAt: row.createdAt.toISOString() };
}

function toInvitation(row: InvitationRow, standing: Invitation['standing']): Invitation {
  return {
    name: row.name,
    season: seasonOf(row),
    memberCount: row.memberCount,
    joining: row.joining,
    rules: row.rules,
    admins: row.admins,
    full: standing === 'new' && row.people >= row.memberLimit,
    standing,
    shortId: standing === 'member' ? row.shortId : null,
  };
}

export function codeIn(text: string): string {
  return text.toLowerCase().replaceAll(/[^a-z0-9]/g, '');
}

export function invitationsService(repository: InvitationsRepository) {
  return {
    async withCode(code: string, userId: string | undefined): Promise<Page<Invitation>> {
      const row = await repository.findByCode(codeIn(code));
      if (row === undefined) {
        return { items: [] };
      }
      const standing = userId === undefined ? 'new' : await repository.standing(row.id, userId);
      return { items: [toInvitation(row, standing)] };
    },
    async accept(code: string, person: Person, language: Language): Promise<AcceptedInvitation> {
      const acceptance = await repository.accept(codeIn(code), person, { language, checkRoom });
      const row = acceptance && (await repository.findById(acceptance.poolId));
      if (acceptance === undefined || row === undefined) {
        throw noInvitation();
      }
      return { invitation: toInvitation(row, acceptance.standing), acceptance };
    },
    async requests(query: ListQuery, poolId: string): Promise<Page<PoolRequest>> {
      return pageFrom(
        query,
        (listing) => repository.requests(poolId, listing),
        toRequest,
        (request) => request.createdAt
      );
    },
    async letIn(poolId: string, requestId: string, admin: Person): Promise<LetIn> {
      const joined = await repository.letIn(poolId, requestId, admin);
      if (joined === undefined) {
        throw noRequest(requestId);
      }
      const { id, name, role, joinedAt, email } = joined;
      return { member: { id, name, you: false, role, joinedAt: joinedAt.toISOString() }, email };
    },
    async decline(poolId: string, requestId: string, admin: Person): Promise<QueuedEmail> {
      const email = await repository.decline(poolId, requestId, admin);
      if (email === undefined) {
        throw noRequest(requestId);
      }
      return email;
    },
  };
}

export type InvitationsService = ReturnType<typeof invitationsService>;
