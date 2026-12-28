import { notifyChange, type SqlExecutor } from '@zigordev/live/server';

export type SeasonNews = 'season.created' | 'season.updated' | 'season.deleted';

export const seasonsChannel = 'seasons';

export async function announceSeason(
  tx: SqlExecutor,
  type: SeasonNews,
  seasonId: string
): Promise<void> {
  await notifyChange(tx, { channel: seasonsChannel, type, id: seasonId });
}
