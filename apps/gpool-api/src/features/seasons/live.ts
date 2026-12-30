import { notifyChange, type SqlExecutor } from '@zigordev/live/server';

export type SeasonNews = 'season.created' | 'season.updated' | 'season.deleted';

export const seasonsChannel = 'seasons';

export function seasonChannel(seasonId: string): string {
  return `season:${seasonId}`;
}

export async function announceSeason(
  tx: SqlExecutor,
  type: SeasonNews,
  seasonId: string
): Promise<void> {
  for (const channel of [seasonsChannel, seasonChannel(seasonId)]) {
    await notifyChange(tx, { channel, type, id: seasonId });
  }
}
