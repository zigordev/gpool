import type { Database } from '@zigordev/events';
import { and, asc, eq, notExists, or, sql } from 'drizzle-orm';
import { groups, matches, seasons, stages, teams } from '../../db/schema.ts';
import type { ScoreLater } from '../scoring/queue.ts';
import { announceSeason } from '../seasons/live.ts';
import { lockSeason } from '../seasons/lock.ts';
import type { NewTeam, TeamChange } from './schemas.ts';

export type TeamRow = typeof teams.$inferSelect;

const firstStage = 1;

function mayPlayIn(tx: Database, groupId: string | null) {
  const itsMatches = tx
    .select({ id: matches.id })
    .from(matches)
    .where(or(eq(matches.homeTeamId, teams.id), eq(matches.awayTeamId, teams.id)));
  return or(sql`${teams.groupId} is not distinct from ${groupId}`, notExists(itsMatches));
}

export function teamsRepository(db: Database, scoreLater: ScoreLater) {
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
        await scoreLater.season(tx, seasonId);
        await announceSeason(tx, 'season.updated', seasonId);
        return rows;
      });
    },
    async find(teamId: string): Promise<TeamRow | undefined> {
      const [team] = await db.select().from(teams).where(eq(teams.id, teamId));
      return team;
    },
    async update(
      { id, seasonId }: Pick<TeamRow, 'id' | 'seasonId'>,
      change: TeamChange
    ): Promise<TeamRow | undefined> {
      const { groupId, names } = change;
      return db.transaction(async (tx) => {
        await lockSeason(tx, seasonId);
        const [team] = await tx
          .update(teams)
          .set({
            ...(groupId === undefined ? {} : { groupId }),
            ...(names === undefined ? {} : { nameEn: names.en, nameEs: names.es }),
            updatedAt: sql`now()`,
          })
          .where(and(eq(teams.id, id), groupId === undefined ? undefined : mayPlayIn(tx, groupId)))
          .returning();
        if (team !== undefined) {
          await scoreLater.season(tx, seasonId);
          await announceSeason(tx, 'season.updated', seasonId);
        }
        return team;
      });
    },
    async remove({ id, seasonId }: Pick<TeamRow, 'id' | 'seasonId'>): Promise<boolean> {
      return db.transaction(async (tx) => {
        await lockSeason(tx, seasonId);
        const removed = await tx.delete(teams).where(eq(teams.id, id)).returning({ id: teams.id });
        if (removed.length === 0) {
          return false;
        }
        await scoreLater.season(tx, seasonId);
        await announceSeason(tx, 'season.updated', seasonId);
        return true;
      });
    },
  };
}

export type TeamsRepository = ReturnType<typeof teamsRepository>;
