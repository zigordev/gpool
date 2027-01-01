import { eq } from 'drizzle-orm';
import type { App } from '../src/app.ts';
import { ledgerLines, poolMembers, users } from '../src/db/schema.ts';

export async function pointsFor({ db }: Pick<App, 'db'>, matchId: string): Promise<string[]> {
  const lines = await db
    .select({ name: users.name, rule: ledgerLines.rule, points: ledgerLines.points })
    .from(ledgerLines)
    .innerJoin(poolMembers, eq(poolMembers.id, ledgerLines.memberId))
    .innerJoin(users, eq(users.id, poolMembers.userId))
    .where(eq(ledgerLines.matchId, matchId))
    .orderBy(users.name);
  return lines.map(({ name, rule, points }) => `${name}: ${points} for ${rule}`);
}
