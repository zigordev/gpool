import { afterEach, describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({
  createAuthClient: vi.fn((options: { readonly onTwoFactorRedirect: () => void }) => ({ options })),
}));
const navigate = vi.hoisted(() => ({ go: vi.fn() }));

vi.mock('@zigordev/auth/client', () => auth);
vi.mock('./navigate.ts', () => navigate);

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('the auth client', () => {
  it.each([
    ['', '/two-factor'],
    ['?next=%2Fjoin%2FK7QP-4DXM', '/two-factor?next=%2Fjoin%2FK7QP-4DXM'],
    ['?next=%2F%2Fevil.example', '/two-factor'],
  ])(
    'is made once, and sends a person with a second step on from "%s" to %s',
    async (search, path) => {
      vi.stubGlobal('window', { location: { search } });
      const { getAuthClient } = await import('./auth-client.ts');
      const client = getAuthClient();

      expect(getAuthClient()).toBe(client);
      expect(auth.createAuthClient).toHaveBeenCalledOnce();
      auth.createAuthClient.mock.lastCall?.[0].onTwoFactorRedirect();
      expect(navigate.go).toHaveBeenCalledWith(path);
    }
  );
});
