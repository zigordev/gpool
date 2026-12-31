import type { AuthEmail } from '@zigordev/auth';
import type { Database } from '@zigordev/events';
import { createLogger } from '@zigordev/otel';
import { captureLogs } from '@zigordev/test/app';
import { describe, expect, it } from 'vitest';
import { requestIdOf } from './emails.ts';
import { authEmailRequest, emailOf, languageOf, sendAuthEmails } from './sign-in.ts';

const product = { name: 'gpool', displayName: 'Gpool', site: 'http://gpool.localhost' };

function message(kind: AuthEmail['kind'], language?: string): AuthEmail {
  const base = {
    to: 'ada@example.com',
    name: 'Ada',
    idempotencyKey: 'key',
    request:
      language === undefined
        ? undefined
        : new Request('http://gpool.localhost', { headers: { 'accept-language': language } }),
  };
  return kind === 'account-exists'
    ? { kind, ...base }
    : { kind, ...base, url: 'http://gpool.localhost/api/auth/link?token=abc' };
}

describe('languageOf', () => {
  it('picks the first language the browser asks for that the emails speak', () => {
    const asking = (header: string) =>
      new Request('http://gpool.localhost', { headers: { 'accept-language': header } });

    expect(languageOf(asking('es-ES,es;q=0.9,en;q=0.8'))).toBe('es');
    expect(languageOf(asking('fr-FR, en-GB;q=0.7'))).toBe('en');
    expect(languageOf(asking('pt-BR,es;q=0.5'))).toBe('es');
    expect(languageOf(asking('de'))).toBe('en');
    expect(languageOf(undefined)).toBe('en');
  });
});

describe('emailOf', () => {
  it('builds each of the four messages, in the language of the request', () => {
    expect(emailOf(message('verify-email'), product).subject).toBe(
      'Confirm your email address for Gpool'
    );
    expect(emailOf(message('reset-password', 'es'), product).subject).toBe(
      'Elige una contraseña nueva para Gpool'
    );
    expect(emailOf(message('account-exists'), product).html).not.toContain('token=abc');
    expect(emailOf(message('delete-account'), product).html).toContain(
      'href="http://gpool.localhost/api/auth/link?token=abc"'
    );
  });

  it('shows the logo that the web app serves, with the name beside it, in each message', () => {
    for (const kind of [
      'verify-email',
      'reset-password',
      'account-exists',
      'delete-account',
    ] as const) {
      const { html } = emailOf(message(kind), product);

      expect(html).toContain('src="http://gpool.localhost/logo/email.png"');
      expect(html).toContain('>Gpool</td>');
    }
  });
});

describe('authEmailRequest', () => {
  it('asks for the email as rendered, to the person by name, labelled with its kind and language', () => {
    const request = authEmailRequest(message('reset-password', 'es'), product);

    expect(request).toEqual({
      to: { email: 'ada@example.com', name: 'Ada' },
      subject: 'Elige una contraseña nueva para Gpool',
      html: expect.stringContaining('token=abc'),
      text: expect.stringContaining('token=abc'),
      tags: { template: 'reset-password', locale: 'es' },
    });
  });

  it('leaves out a name that an address header cannot carry', () => {
    for (const name of ['', '   ', 'Ada\nBcc: eve@example.com', 'a'.repeat(201)]) {
      expect(authEmailRequest({ ...message('account-exists'), name }, product).to).toEqual({
        email: 'ada@example.com',
      });
    }
  });
});

interface SavedRow {
  readonly topic: string;
  readonly key: string;
  readonly value: { readonly id: string; readonly type: string; readonly data: unknown };
}

function outbox(): { readonly db: Database; readonly rows: SavedRow[] } {
  const rows: SavedRow[] = [];
  const db = {
    insert: () => ({
      values: async (row: SavedRow) => {
        rows.push(row);
      },
    }),
  } as unknown as Database;
  return { db, rows };
}

describe('sendAuthEmails', () => {
  it('saves a request event in the outbox, with an id that its key decides, and logs no address', async () => {
    const logs = captureLogs();
    const { db, rows } = outbox();
    const send = sendAuthEmails({
      db,
      app: 'gpool-api',
      topic: 'notifications.requests.gpool-api',
      product,
      logger: createLogger({ service: 'test', destination: logs }),
    });

    await send(message('verify-email'));
    await send(message('verify-email'));

    const id = requestIdOf('gpool-api', 'key');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      topic: 'notifications.requests.gpool-api',
      key: id,
      value: { id, type: 'email.requested', data: { to: { email: 'ada@example.com' } } },
    });
    expect(rows[1]?.value.id).toBe(id);
    expect(logs.find('email.requested')).toEqual([
      expect.objectContaining({ requestId: id, template: 'verify-email' }),
      expect.objectContaining({ requestId: id, template: 'verify-email' }),
    ]);
    expect(JSON.stringify(logs.lines)).not.toMatch(/ada@example\.com|token=abc/);
  });

  it('fails, and saves nothing, when the address is no address', async () => {
    const { db, rows } = outbox();
    const send = sendAuthEmails({
      db,
      app: 'gpool-api',
      topic: 'notifications.requests.gpool-api',
      product,
      logger: createLogger({ service: 'test', destination: captureLogs() }),
    });

    await expect(send({ ...message('verify-email'), to: 'not an address' })).rejects.toThrow();
    expect(rows).toEqual([]);
  });
});
