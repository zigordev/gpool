import type { Database } from '@zigordev/events';
import { and, asc, eq, exists, inArray, lt, notExists, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import {
  matches,
  results,
  rounds,
  scorePicks,
  seasons,
  stages,
  teams,
  winnerPicks,
} from '../../db/schema.ts';
import { fitPicksToTeams } from '../picks/teams.ts';
import type { ScoreLater } from '../scoring/queue.ts';
import { announceSeason } from '../seasons/live.ts';
import { lockSeason } from '../seasons/lock.ts';
import { toTeam } from '../teams/service.ts';
import type { SeasonSoFar } from './calendar.ts';
import type { PlannedMatch } from './rules.ts';

export const hoursUntilResult = 2;

export const homeTeams = alias(teams, 'home_team');
export const awayTeams = alias(teams, 'away_team');

function resultOf(db: Database) {
  return db.select({ id: results.id }).from(results).where(eq(results.matchId, matches.id));
}

export function roundsOfSeason(db: Database, seasonId: string | typeof seasons.id) {
  return db
    .select({ id: rounds.id })
    .from(rounds)
    .innerJoin(stages, eq(stages.id, rounds.stageId))
    .where(eq(stages.seasonId, seasonId));
}

export function lacksResult(db: Database) {
  return and(
    lt(matches.kickOff, sql`now() - make_interval(hours => ${hoursUntilResult})`),
    notExists(resultOf(db))
  );
}

export function matchRows(db: Database) {
  return db
    .select({ match: matches, home: homeTeams, away: awayTeams, result: results })
    .from(matches)
    .leftJoin(homeTeams, eq(homeTeams.id, matches.homeTeamId))
    .leftJoin(awayTeams, eq(awayTeams.id, matches.awayTeamId))
    .leftJoin(results, eq(results.matchId, matches.id));
}

export type MatchRow = Awaited<ReturnType<typeof matchRows>>[number];

const byKickOff = [asc(matches.kickOff), asc(matches.id)] as const;

export async function matchesWithoutResult(db: Database, seasonId: string): Promise<MatchRow[]> {
  return matchRows(db)
    .where(and(inArray(matches.roundId, roundsOfSeason(db, seasonId)), lacksResult(db)))
    .orderBy(...byKickOff);
}

export async function knockoutMatches(db: Database, seasonId: string): Promise<MatchRow[]> {
  const inKnockout = db
    .select({ id: rounds.id })
    .from(rounds)
    .innerJoin(stages, eq(stages.id, rounds.stageId))
    .where(and(eq(stages.seasonId, seasonId), eq(stages.kind, 'knockout')));
  return matchRows(db)
    .where(inArray(matches.roundId, inKnockout))
    .orderBy(...byKickOff);
}

export async function countMissingResults(db: Database): Promise<number> {
  return db.$count(matches, lacksResult(db));
}

async function seasonSoFar(db: Database, seasonId: string): Promise<SeasonSoFar | undefined> {
  const [season] = await db
    .select({ name: seasons.name })
    .from(seasons)
    .where(eq(seasons.id, seasonId));
  if (season === undefined) {
    return undefined;
  }
  const roundRows = await db
    .select({ round: rounds, stage: stages.kind })
    .from(rounds)
    .innerJoin(stages, eq(stages.id, rounds.stageId))
    .where(eq(stages.seasonId, seasonId))
    .orderBy(asc(stages.position), asc(rounds.position));
  const teamRows = await db.select().from(teams).where(eq(teams.seasonId, seasonId));
  const known = await db
    .select({ match: matches, hasResult: sql<boolean>`${exists(resultOf(db))}` })
    .from(matches)
    .where(inArray(matches.roundId, roundsOfSeason(db, seasonId)));
  return {
    name: season.name,
    rounds: roundRows.map(({ round, stage }) => ({ ...round, stage })),
    teams: teamRows.map(toTeam),
    matches: known.map(({ match, hasResult }) => ({
      ...match,
      kickOff: match.kickOff.getTime(),
      hasResult,
    })),
  };
}

export function matchesRepository(db: Database, scoreLater: ScoreLater) {
  return {
    season: async (seasonId: string) => seasonSoFar(db, seasonId),
    async round(roundId: string) {
      const [round] = await db
        .select({ round: rounds, stage: stages })
        .from(rounds)
        .innerJoin(stages, eq(stages.id, rounds.stageId))
        .where(eq(rounds.id, roundId));
      return round;
    },
    async matchesOf(roundId: string): Promise<MatchRow[]> {
      return matchRows(db)
        .where(eq(matches.roundId, roundId))
        .orderBy(...byKickOff);
    },
    async find(matchId: string): Promise<MatchRow | undefined> {
      const [match] = await matchRows(db).where(eq(matches.id, matchId));
      return match;
    },
    async picksOf(matchId: string) {
      return {
        pickCount: await db.$count(scorePicks, eq(scorePicks.matchId, matchId)),
        winnerPickCount: await db.$count(winnerPicks, eq(winnerPicks.matchId, matchId)),
      };
    },
    async write(
      seasonId: string,
      decide: (season: SeasonSoFar) => readonly PlannedMatch[]
    ): Promise<MatchRow[] | undefined> {
      return db.transaction(async (tx) => {
        await lockSeason(tx, seasonId);
        const season = await seasonSoFar(tx, seasonId);
        if (season === undefined) {
          return undefined;
        }
        const teamsBefore = new Map(season.matches.map((match) => [match.id, match]));
        const ids: string[] = [];
        const added: (typeof matches.$inferInsert)[] = [];
        for (const { id, kickOff, ...match } of decide(season)) {
          const values = {
            roundId: match.roundId,
            number: match.number,
            homeTeamId: match.homeTeamId,
            awayTeamId: match.awayTeamId,
            homeOrigin: match.homeOrigin,
            awayOrigin: match.awayOrigin,
            kickOff: new Date(kickOff),
          };
          const before = id === null ? undefined : teamsBefore.get(id);
          if (id === null || before === undefined) {
            added.push(values);
          } else {
            ids.push(id);
            await tx
              .update(matches)
              .set({ ...values, updatedAt: sql`now()` })
              .where(eq(matches.id, id));
            await fitPicksToTeams(tx, { matchId: id, before, after: values });
          }
        }
        if (added.length > 0) {
          const rows = await tx.insert(matches).values(added).returning({ id: matches.id });
          ids.push(...rows.map(({ id }) => id));
        }
        await scoreLater.season(tx, seasonId);
        await announceSeason(tx, 'season.updated', seasonId);
        return matchRows(tx)
          .where(inArray(matches.id, ids))
          .orderBy(...byKickOff);
      });
    },
    async remove(seasonId: string, matchId: string): Promise<boolean> {
      return db.transaction(async (tx) => {
        await lockSeason(tx, seasonId);
        const removed = await tx
          .delete(matches)
          .where(and(eq(matches.id, matchId), notExists(resultOf(tx))))
          .returning({ id: matches.id });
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

export type MatchesRepository = ReturnType<typeof matchesRepository>;
