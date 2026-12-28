import type { Database } from '@zigordev/events';
import { asc, eq, sql } from 'drizzle-orm';
import { players, teams } from '../../db/schema.ts';
import { announceSeason } from '../seasons/live.ts';
import { lockSeason } from '../seasons/lock.ts';
import type { NewPlayer, PlayerChange } from './schemas.ts';

export type PlayerRow = typeof players.$inferSelect;

function teamIn(db: Database, teamId: string) {
  return db.select({ seasonId: teams.seasonId }).from(teams).where(eq(teams.id, teamId));
}

async function announceSquad(tx: Database, teamId: string): Promise<void> {
  for (const { seasonId } of await teamIn(tx, teamId)) {
    await announceSeason(tx, 'season.updated', seasonId);
  }
}

export function playersRepository(db: Database) {
  return {
    async hasTeam(teamId: string): Promise<boolean> {
      return (await db.$count(teams, eq(teams.id, teamId))) > 0;
    },
    async teamOf(playerId: string): Promise<string | undefined> {
      const [player] = await db
        .select({ teamId: players.teamId })
        .from(players)
        .where(eq(players.id, playerId));
      return player?.teamId;
    },
    async squadOf(teamId: string): Promise<PlayerRow[]> {
      return db
        .select()
        .from(players)
        .where(eq(players.teamId, teamId))
        .orderBy(asc(players.shirtNumber), asc(players.id));
    },
    async add(teamId: string, added: readonly NewPlayer[]): Promise<PlayerRow[] | undefined> {
      return db.transaction(async (tx) => {
        const [team] = await teamIn(tx, teamId).for('key share');
        if (team === undefined) {
          return undefined;
        }
        const rows = await tx
          .insert(players)
          .values(added.map((player) => ({ ...player, teamId })))
          .returning();
        await announceSeason(tx, 'season.updated', team.seasonId);
        return rows;
      });
    },
    async update(playerId: string, change: PlayerChange): Promise<PlayerRow | undefined> {
      const { name, position, shirtNumber } = change;
      return db.transaction(async (tx) => {
        const [player] = await tx
          .update(players)
          .set({
            ...(name === undefined ? {} : { name }),
            ...(position === undefined ? {} : { position }),
            ...(shirtNumber === undefined ? {} : { shirtNumber }),
            updatedAt: sql`now()`,
          })
          .where(eq(players.id, playerId))
          .returning();
        if (player !== undefined) {
          await announceSquad(tx, player.teamId);
        }
        return player;
      });
    },
    async remove(playerId: string): Promise<boolean> {
      return db.transaction(async (tx) => {
        const [team] = await tx
          .select({ seasonId: teams.seasonId })
          .from(teams)
          .innerJoin(players, eq(players.teamId, teams.id))
          .where(eq(players.id, playerId));
        if (team === undefined) {
          return false;
        }
        await lockSeason(tx, team.seasonId);
        const removed = await tx
          .delete(players)
          .where(eq(players.id, playerId))
          .returning({ id: players.id });
        if (removed.length === 0) {
          return false;
        }
        await announceSeason(tx, 'season.updated', team.seasonId);
        return true;
      });
    },
  };
}

export type PlayersRepository = ReturnType<typeof playersRepository>;
