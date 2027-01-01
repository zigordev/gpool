import type { Database } from '@zigordev/events';
import { eq, sql } from 'drizzle-orm';
import { results } from '../../db/schema.ts';
import type { ScoreLater } from '../scoring/queue.ts';
import { announceSeason } from '../seasons/live.ts';
import { lockSeason } from '../seasons/lock.ts';
import type { Result } from './schemas.ts';

export type ResultRow = typeof results.$inferSelect;

function columnsOf({ afterNinetyMinutes, afterExtraTime, shootOut, bestPlayerId }: Result) {
  return {
    homeGoals: afterNinetyMinutes.home,
    awayGoals: afterNinetyMinutes.away,
    homeGoalsAfterExtraTime: afterExtraTime?.home ?? null,
    awayGoalsAfterExtraTime: afterExtraTime?.away ?? null,
    homeShootOut: shootOut?.home ?? null,
    awayShootOut: shootOut?.away ?? null,
    bestPlayerId,
  };
}

export function resultsRepository(db: Database, scoreLater: ScoreLater) {
  return {
    async save(
      seasonId: string,
      matchId: string,
      decide: (tx: Database) => Promise<Result>
    ): Promise<ResultRow> {
      return db.transaction(async (tx) => {
        await lockSeason(tx, seasonId);
        const columns = columnsOf(await decide(tx));
        const [saved] = await tx
          .insert(results)
          .values({ matchId, ...columns })
          .onConflictDoUpdate({
            target: results.matchId,
            set: { ...columns, updatedAt: sql`now()` },
          })
          .returning();
        await scoreLater.match(tx, matchId);
        await announceSeason(tx, 'season.updated', seasonId);
        return saved as ResultRow;
      });
    },
    async remove(seasonId: string, matchId: string): Promise<boolean> {
      return db.transaction(async (tx) => {
        await lockSeason(tx, seasonId);
        const removed = await tx
          .delete(results)
          .where(eq(results.matchId, matchId))
          .returning({ id: results.id });
        if (removed.length > 0) {
          await scoreLater.match(tx, matchId);
          await announceSeason(tx, 'season.updated', seasonId);
        }
        return removed.length > 0;
      });
    },
  };
}

export type ResultsRepository = ReturnType<typeof resultsRepository>;
