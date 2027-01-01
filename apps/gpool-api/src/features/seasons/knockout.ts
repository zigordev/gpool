import type { Database } from '@zigordev/events';
import { and, eq, exists, type SQLWrapper, sql } from 'drizzle-orm';
import { rounds, stages } from '../../db/schema.ts';
import type { RoundKind } from './formats.ts';

export async function knockoutRounds(
  db: Database,
  seasonId: string | SQLWrapper
): Promise<RoundKind[]> {
  const found = await db
    .select({ kind: rounds.kind })
    .from(rounds)
    .innerJoin(stages, and(eq(stages.id, rounds.stageId), eq(stages.kind, 'knockout')))
    .where(eq(stages.seasonId, seasonId));
  return found.map(({ kind }) => kind);
}

export function hasKnockout(db: Database, seasonId: SQLWrapper) {
  const knockout = db
    .select({ id: stages.id })
    .from(stages)
    .where(and(eq(stages.seasonId, seasonId), eq(stages.kind, 'knockout')));
  return sql<boolean>`${exists(knockout)}`;
}
