import type { Language } from '@zigordev/email';
import type { Database } from '@zigordev/events';
import { ne, sql } from 'drizzle-orm';
import { emailSettings } from '../../db/schema.ts';

export async function rememberLanguage(
  tx: Database,
  userId: string,
  language: Language
): Promise<void> {
  await tx
    .insert(emailSettings)
    .values({ userId, language })
    .onConflictDoUpdate({
      target: emailSettings.userId,
      set: { language, updatedAt: sql`now()` },
      setWhere: ne(emailSettings.language, language),
    });
}
