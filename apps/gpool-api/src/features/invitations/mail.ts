import { fillEmail, type Language } from '@zigordev/email';
import { addToOutbox, type Database } from '@zigordev/events';
import { emailRequested } from '@zigordev/notifications-events';
import { sql } from 'drizzle-orm';
import { emailSettings, users } from '../../db/schema.ts';
import { poolEmails } from '../../generated/emails.ts';
import { recipientOf, requestIdOf } from '../../plugins/emails.ts';

export type PoolEmailKind = keyof typeof poolEmails;

export interface Reader {
  readonly email: string;
  readonly name: string;
  readonly language: Language;
}

export const readerColumns = {
  id: users.id,
  name: users.name,
  email: users.email,
  language: sql<Language>`coalesce(${emailSettings.language}, 'en')`,
} as const;

export interface PoolMessage {
  readonly kind: PoolEmailKind;
  readonly to: Reader;
  readonly key: string;
  readonly names: Readonly<Record<string, string>>;
  readonly path?: string;
}

export interface QueuedEmail {
  readonly requestId: string;
  readonly template: PoolEmailKind;
}

export type QueuePoolEmail = (tx: Database, message: PoolMessage) => Promise<QueuedEmail>;

export interface PoolEmailOptions {
  readonly app: string;
  readonly topic: string;
  readonly site: string | undefined;
}

const longestName = 60;

export function safeName(name: string): string {
  const plain = name.replaceAll(/\s+/g, ' ').trim();
  const characters = [...plain];
  const short =
    characters.length > longestName ? `${characters.slice(0, longestName - 1).join('')}…` : plain;
  return short.replaceAll(/\.(?=\p{L})/gu, '. ').replaceAll(/:(?=\/)/g, ': ');
}

export function logEmails(
  log: { readonly info: (line: object) => void },
  emails: readonly QueuedEmail[]
): void {
  for (const { requestId, template } of emails) {
    log.info({ event: 'email.requested', requestId, template });
  }
}

export function siteOf(site: string | undefined): string {
  if (site === undefined) {
    throw new Error('An email needs AUTH_URL, the address of the web app');
  }
  return site;
}

export function addressIn(site: string, language: Language, path: string): string {
  return new URL(language === 'en' ? path : `/${language}${path}`, site).href;
}

export function poolEmailQueue({ app, topic, ...options }: PoolEmailOptions): QueuePoolEmail {
  return async (tx, { kind, to, key, names, path }) => {
    const { language } = to;
    const site = siteOf(options.site);
    const values = Object.entries(names).map(([place, name]) => [place, safeName(name)]);
    const request = await addToOutbox(tx, {
      topic,
      event: emailRequested,
      data: {
        to: recipientOf(to.email, to.name),
        ...fillEmail(poolEmails[kind][language], {
          ...Object.fromEntries(values),
          site,
          ...(path === undefined ? {} : { link: addressIn(site, language, path) }),
        }),
        tags: { template: kind, locale: language },
      },
      id: requestIdOf(app, key),
    });
    return { requestId: request.id, template: kind };
  };
}
