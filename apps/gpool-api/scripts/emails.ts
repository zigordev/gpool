import { writeFileSync } from 'node:fs';
import { renderPoolEmails } from '../src/features/invitations/email.ts';

const poolEmails = await renderPoolEmails();

writeFileSync(
  new URL('../src/generated/emails.ts', import.meta.url),
  [
    "import type { EmailTemplate, Language } from '@zigordev/email';",
    '',
    `export const poolEmails = ${JSON.stringify(poolEmails, null, 2)} satisfies Record<string, Record<Language, EmailTemplate>>;`,
    '',
  ].join('\n')
);
