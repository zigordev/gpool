import { afterCursor, type CursorValue, keysetOrder, type SortDirection } from '@zigordev/api';
import type { Database } from '@zigordev/events';
import { and, asc, eq, inArray, notExists, sql } from 'drizzle-orm';
import {
  competitions,
  groups,
  matches,
  players,
  rounds,
  seasons,
  stages,
  teams,
} from '../../db/schema.ts';
import {
  knockoutMatches,
  lacksResult,
  matchesWithoutResult,
  roundsOfSeason,
} from '../matches/repository.ts';
import type { SeasonPlan } from './formats.ts';
import { announceSeason } from './live.ts';
import { lockSeason } from './lock.ts';
import type { SeasonChange } from './schemas.ts';

export interface SeasonListing {
  readonly direction: SortDirection;
  readonly after: readonly CursorValue[] | undefined;
  readonly limit: number;
}

export interface NewSeason {
  readonly competitionId?: string | undefined;
  readonly competitionNames?: { readonly en: string; readonly es: string } | undefined;
  readonly name: string;
}

export const plannedMatches = sql<number>`(select coalesce(sum(${rounds.matchCount}), 0)::int from ${rounds} inner join ${stages} on ${stages.id} = ${rounds.stageId} where ${stages.seasonId} = ${seasons.id})`;

function idOf(rows: readonly { readonly id: string }[]): string {
  const [row] = rows;
  if (row === undefined) {
    throw new Error('The database returned no id for a new row');
  }
  return row.id;
}

function seasonRows(db: Database) {
  return db
    .select({
      id: seasons.id,
      name: seasons.name,
      competitionId: competitions.id,
      competitionNameEn: competitions.nameEn,
      competitionNameEs: competitions.nameEs,
      teamCount: seasons.teamCount,
      knownTeams: db.$count(teams, eq(teams.seasonId, seasons.id)),
      matchCount: plannedMatches,
      missingResults: db.$count(
        matches,
        and(inArray(matches.roundId, roundsOfSeason(db, seasons.id)), lacksResult(db))
      ),
      createdAt: seasons.createdAt,
      updatedAt: seasons.updatedAt,
    })
    .from(seasons)
    .innerJoin(competitions, eq(competitions.id, seasons.competitionId));
}

export function seasonsRepository(db: Database) {
  return {
    async list(listing: SeasonListing) {
      const columns = [seasons.createdAt, seasons.id] as const;
      return seasonRows(db)
        .where(afterCursor(columns, listing.direction, listing.after))
        .orderBy(...keysetOrder(columns, listing.direction))
        .limit(listing.limit + 1);
    },
    async find(seasonId: string) {
      const [season] = await seasonRows(db).where(eq(seasons.id, seasonId));
      return season;
    },
    async partsOf(seasonId: string) {
      const ofSeason = eq(stages.seasonId, seasonId);
      const [stageRows, groupRows, roundRows, teamRows, unplayed, inKnockout] = await Promise.all([
        db.select().from(stages).where(ofSeason).orderBy(asc(stages.position)),
        db
          .select({ group: groups })
          .from(groups)
          .innerJoin(stages, eq(stages.id, groups.stageId))
          .where(ofSeason)
          .orderBy(asc(groups.position)),
        db
          .select({
            round: rounds,
            knownMatches: db.$count(matches, eq(matches.roundId, rounds.id)),
            missingResults: db.$count(
              matches,
              and(eq(matches.roundId, rounds.id), lacksResult(db))
            ),
          })
          .from(rounds)
          .innerJoin(stages, eq(stages.id, rounds.stageId))
          .where(ofSeason)
          .orderBy(asc(rounds.position)),
        db
          .select({ team: teams, playerCount: db.$count(players, eq(players.teamId, teams.id)) })
          .from(teams)
          .where(eq(teams.seasonId, seasonId))
          .orderBy(asc(teams.id)),
        matchesWithoutResult(db, seasonId),
        knockoutMatches(db, seasonId),
      ]);
      return {
        stages: stageRows,
        groups: groupRows.map(({ group }) => group),
        rounds: roundRows.map(({ round, ...counts }) => ({ ...round, ...counts })),
        teams: teamRows,
        matchesWithoutResult: unplayed,
        knockoutMatches: inKnockout,
      };
    },
    async hasCompetition(competitionId: string): Promise<boolean> {
      return (await db.$count(competitions, eq(competitions.id, competitionId))) > 0;
    },
    async create(season: NewSeason, plan: SeasonPlan): Promise<string> {
      return db.transaction(async (tx) => {
        const names = season.competitionNames;
        const competitionId =
          names === undefined
            ? (season.competitionId as string)
            : idOf(
                await tx
                  .insert(competitions)
                  .values({ nameEn: names.en, nameEs: names.es })
                  .returning({ id: competitions.id })
              );
        const seasonId = idOf(
          await tx
            .insert(seasons)
            .values({ competitionId, name: season.name, teamCount: plan.teamCount })
            .returning({ id: seasons.id })
        );
        for (const [index, stage] of plan.stages.entries()) {
          const stageId = idOf(
            await tx
              .insert(stages)
              .values({ seasonId, position: index + 1, kind: stage.kind })
              .returning({ id: stages.id })
          );
          if (stage.groups.length > 0) {
            await tx
              .insert(groups)
              .values(stage.groups.map((group, at) => ({ ...group, stageId, position: at + 1 })));
          }
          await tx
            .insert(rounds)
            .values(stage.rounds.map((round, at) => ({ ...round, stageId, position: at + 1 })));
        }
        await announceSeason(tx, 'season.created', seasonId);
        return seasonId;
      });
    },
    async update(seasonId: string, change: SeasonChange): Promise<boolean> {
      return db.transaction(async (tx) => {
        const [season] = await tx
          .update(seasons)
          .set({
            ...(change.name === undefined ? {} : { name: change.name }),
            updatedAt: sql`now()`,
          })
          .where(eq(seasons.id, seasonId))
          .returning({ competitionId: seasons.competitionId });
        if (season === undefined) {
          return false;
        }
        const names = change.competitionNames;
        if (names !== undefined) {
          await tx
            .update(competitions)
            .set({ nameEn: names.en, nameEs: names.es, updatedAt: sql`now()` })
            .where(eq(competitions.id, season.competitionId));
        }
        await announceSeason(tx, 'season.updated', seasonId);
        return true;
      });
    },
    async remove(seasonId: string): Promise<boolean> {
      return db.transaction(async (tx) => {
        await lockSeason(tx, seasonId);
        await tx.delete(matches).where(inArray(matches.roundId, roundsOfSeason(tx, seasonId)));
        const [season] = await tx
          .delete(seasons)
          .where(eq(seasons.id, seasonId))
          .returning({ competitionId: seasons.competitionId });
        if (season === undefined) {
          return false;
        }
        await tx
          .delete(competitions)
          .where(
            and(
              eq(competitions.id, season.competitionId),
              notExists(
                tx
                  .select({ id: seasons.id })
                  .from(seasons)
                  .where(eq(seasons.competitionId, competitions.id))
              )
            )
          );
        await announceSeason(tx, 'season.deleted', seasonId);
        return true;
      });
    },
  };
}

export type SeasonsRepository = ReturnType<typeof seasonsRepository>;
export type SeasonRow = Awaited<ReturnType<SeasonsRepository['list']>>[number];
export type SeasonParts = Awaited<ReturnType<SeasonsRepository['partsOf']>>;
