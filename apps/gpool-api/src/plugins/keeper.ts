import { forbidden } from '@zigordev/api';
import type { AuthUser } from '@zigordev/auth';
import { userOf } from '@zigordev/auth/fastify';
import type { preValidationAsyncHookHandler } from 'fastify';

export type Person = Pick<AuthUser, 'email' | 'emailVerified'>;
export type IsKeeper = (person: Person) => boolean;

export function keepersOf(emails: readonly string[]): IsKeeper {
  const known = new Set(emails.map((email) => email.toLowerCase()));
  return (person) => person.emailVerified && known.has(person.email.toLowerCase());
}

export function onlyKeeper(isKeeper: IsKeeper): preValidationAsyncHookHandler {
  return async (request) => {
    if (!isKeeper(userOf(request))) {
      throw forbidden('Only the keeper of the match data may do this.');
    }
  };
}
