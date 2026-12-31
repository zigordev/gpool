import {
  conflict,
  decodeCursor,
  invalidFields,
  notFound,
  type Page,
  pageOf,
  parseSort,
} from '@zigordev/api';
import { breaksReference, breaksUnique } from '../../db/errors.ts';
import { toMatch } from '../matches/service.ts';
import { toTeam } from '../teams/service.ts';
import { tournamentPlan } from './formats.ts';
import type { SeasonParts, SeasonRow, SeasonsRepository } from './repository.ts';
import type {
  Bracket,
  CreateSeason,
  ListSeasons,
  Season,
  SeasonChange,
  SeasonDetail,
  Stage,
} from './schemas.ts';
import { flawsInTree } from './tree.ts';

function toSeason(row: SeasonRow): Season {
  return {
    id: row.id,
    name: row.name,
    competition: {
      id: row.competitionId,
      names: { en: row.competitionNameEn, es: row.competitionNameEs },
    },
    teamCount: row.teamCount,
    knownTeams: row.knownTeams,
    matchCount: row.matchCount,
    missingResults: row.missingResults,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toStages(parts: SeasonParts): Stage[] {
  return parts.stages.map((stage) => ({
    id: stage.id,
    kind: stage.kind,
    groups: parts.groups
      .filter((group) => group.stageId === stage.id)
      .map(({ id, name, teamCount }) => ({ id, name, teamCount })),
    rounds: parts.rounds
      .filter((round) => round.stageId === stage.id)
      .map(({ id, kind, position, matchCount, knownMatches, missingResults }) => ({
        id,
        kind,
        position,
        matchCount,
        knownMatches,
        missingResults,
      })),
  }));
}

function toBracket({ stages, groups, rounds, knockoutMatches }: SeasonParts): Bracket | null {
  const inKnockout = stages
    .filter(({ kind }) => kind === 'knockout')
    .flatMap(({ id }) => rounds.filter(({ stageId }) => stageId === id));
  if (inKnockout.length === 0) {
    return null;
  }
  const flaws = flawsInTree({
    groups,
    rounds: inKnockout,
    matches: knockoutMatches.map(({ match }) => match),
  });
  const matches = new Map(knockoutMatches.map((row) => [row.match.id, toMatch(row)]));
  return {
    flaws: flaws.map(({ matchId, ...flaw }) => ({
      ...flaw,
      match: matchId === null ? null : (matches.get(matchId) ?? null),
    })),
  };
}

function missing(seasonId: string): Error {
  return notFound('season.not_found', 'No season has this id.', { seasonId });
}

function hasPools(seasonId: string): Error {
  return conflict('season.has_pools', 'A pool follows this season, so it stays.', { seasonId });
}

async function unlessTaken<T>(write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (error) {
    if (breaksUnique(error, 'competitions_name_en_key')) {
      throw conflict('competition.exists', 'Another competition has this English name.');
    }
    if (breaksUnique(error, 'seasons_competition_id_name_key')) {
      throw conflict('season.exists', 'Another season of this competition has this name.');
    }
    throw error;
  }
}

export function seasonsService(repository: SeasonsRepository) {
  async function get(seasonId: string): Promise<SeasonDetail> {
    const row = await repository.find(seasonId);
    if (row === undefined) {
      throw missing(seasonId);
    }
    const parts = await repository.partsOf(seasonId);
    return {
      ...toSeason(row),
      stages: toStages(parts),
      teams: parts.teams.map(({ team, playerCount }) => ({ ...toTeam(team), playerCount })),
      matchesWithoutResult: parts.matchesWithoutResult.map(toMatch),
      bracket: toBracket(parts),
    };
  }

  return {
    get,
    async list(query: ListSeasons): Promise<Page<Season>> {
      const { field, direction } = parseSort(query.sort);
      const rows = await repository.list({
        direction,
        after: query.cursor === undefined ? undefined : decodeCursor(query.cursor, query.sort, 2),
        limit: query.limit,
      });
      return pageOf(rows.map(toSeason), query.limit, query.sort, (season) => [
        season[field],
        season.id,
      ]);
    },
    async create(season: CreateSeason): Promise<SeasonDetail> {
      const { competitionId, format } = season;
      if (competitionId !== undefined && !(await repository.hasCompetition(competitionId))) {
        throw invalidFields([
          {
            in: 'body',
            pointer: '/competitionId',
            code: 'unknown_competition',
            detail: 'is no competition that Gpool holds',
          },
        ]);
      }
      return get(await unlessTaken(() => repository.create(season, tournamentPlan(format))));
    },
    async update(seasonId: string, change: SeasonChange): Promise<SeasonDetail> {
      if (!(await unlessTaken(() => repository.update(seasonId, change)))) {
        throw missing(seasonId);
      }
      return get(seasonId);
    },
    async remove(seasonId: string): Promise<void> {
      try {
        if (!(await repository.remove(seasonId))) {
          throw missing(seasonId);
        }
      } catch (error) {
        throw breaksReference(error, 'pools_season_id_seasons_id_fk') ? hasPools(seasonId) : error;
      }
    },
  };
}
