import type { AuthEmail, AuthEmailSender } from '@zigordev/auth';
import {
  accountExists,
  deleteAccount,
  type Email,
  type EmailProduct,
  type Language,
  resetPassword,
  verifyEmail,
} from '@zigordev/email';
import { addToOutbox, type Database } from '@zigordev/events';
import { type EmailRequest, emailRequested } from '@zigordev/notifications-events';
import type { Logger } from '@zigordev/otel';
import { languageIn, recipientOf, requestIdOf } from './emails.ts';

export function languageOf(request: Request | undefined): Language {
  return languageIn(request?.headers.get('accept-language'));
}

export function emailOf(message: AuthEmail, product: EmailProduct): Email {
  const lang = languageOf(message.request);
  switch (message.kind) {
    case 'verify-email':
      return verifyEmail({ lang, product, link: message.url });
    case 'reset-password':
      return resetPassword({ lang, product, link: message.url });
    case 'account-exists':
      return accountExists({ lang, product });
    case 'delete-account':
      return deleteAccount({ lang, product, link: message.url });
  }
}

export function authEmailRequest(message: AuthEmail, product: EmailProduct): EmailRequest {
  const email = emailOf(message, product);
  return {
    to: recipientOf(message.to, message.name),
    subject: email.subject,
    html: email.html,
    text: email.text,
    tags: { template: message.kind, locale: languageOf(message.request) },
  };
}

export interface AuthEmailsOptions {
  readonly db: Database;
  readonly app: string;
  readonly topic: string;
  readonly product: EmailProduct;
  readonly logger: Logger;
}

export function sendAuthEmails(options: AuthEmailsOptions): AuthEmailSender {
  const { db, app, topic, product, logger } = options;
  return async (message) => {
    const request = await addToOutbox(db, {
      topic,
      event: emailRequested,
      data: authEmailRequest(message, product),
      id: requestIdOf(app, message.idempotencyKey),
    });
    logger.info({ event: 'email.requested', requestId: request.id, template: message.kind });
  };
}
