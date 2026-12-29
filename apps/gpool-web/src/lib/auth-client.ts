import { type AuthClient, createAuthClient } from '@zigordev/auth/client';
import { go } from './navigate.ts';
import { localPath, withNext } from './paths.ts';

let client: AuthClient | undefined;

export function getAuthClient(): AuthClient {
  client ??= createAuthClient({
    onTwoFactorRedirect: () => {
      const next = new URLSearchParams(window.location.search).get('next');
      go(withNext('/two-factor', localPath(next)));
    },
  });
  return client;
}
