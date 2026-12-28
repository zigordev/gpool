import type { Database } from '@zigordev/events';
import { and, asc, eq, sql } from 'drizzle-orm';
import { groups, seasons, stages, teams } from '../../db/schema.ts';
import { announceSeason } from '../seasons/live.ts';
import type { NewTeam, TeamChange } from './schemas.ts';

export type TeamRow = typeof teams.$inferSelect;

const firstStage = 1;

export function teamsRepository(db: Database) {
  return {
    async hasSeason(seasonId: string): Promise<boolean> {
      return (await db.$count(seasons, eq(seasons.id, seasonId))) > 0;
    },
    async groupsOf(seasonId: string) {
      return db
        .select({
          id: groups.id,
          name: groups.name,
          teamCount: groups.teamCount,
          knownTeams: db.$count(teams, eq(teams.groupId, groups.id)),
        })
        .from(groups)
        .innerJoin(stages, eq(stages.id, groups.stageId))
        .where(and(eq(stages.seasonId, seasonId), eq(stages.position, firstStage)))
        .orderBy(asc(groups.position));
    },
    async teamsOf(seasonId: string): Promise<TeamRow[]> {
      return db.select().from(teams).where(eq(teams.seasonId, seasonId));
    },
    async add(seasonId: string, added: readonly NewTeam[]): Promise<TeamRow[]> {
      return db.transaction(async (tx) => {
        const rows = await tx
          .insert(teams)
          .values(
            added.map(({ groupId, names }) => ({
              seasonId,
              groupId,
              nameEn: names.en,
              nameEs: names.es,
            }))
          )
          .returning();
        await announceSeason(tx, 'season.updated', seasonId);
        return rows;
      });
    },
    async find(teamId: string): Promise<TeamRow | undefined> {
      const [team] = await db.select().from(teams).where(eq(teams.id, teamId));
      return team;
    },
    async update(teamId: string, change: TeamChange): Promise<TeamRow | undefined> {
      const { groupId, names } = change;
      return db.transaction(async (tx) => {
        const [team] = await tx
          .update(teams)
          .set({
            ...(groupId === undefined ? {} : { groupId }),
            ...(names === undefined ? {} : { nameEn: names.en, nameEs: names.es }),
            updatedAt: sql`now()`,
          })
          .where(eq(teams.id, teamId))
          .returning();
        if (team !== undefined) {
          await announceSeason(tx, 'season.updated', team.seasonId);
        }
        return team;
      });
    },
    async remove(teamId: string): Promise<boolean> {
      return db.transaction(async (tx) => {
        const [team] = await tx
          .delete(teams)
          .where(eq(teams.id, teamId))
          .returning({ seasonId: teams.seasonId });
        if (team === undefined) {
          return false;
        }
        await announceSeason(tx, 'season.updated', team.seasonId);
        return true;
      });
    },
  };
}

export type TeamsRepository = ReturnType<typeof teamsRepository>;
