import { conflict, type FieldError, invalidFields, notFound } from '@zigordev/api';
import { breaksReference, breaksUnique } from '../../db/errors.ts';
import type { PlayersRepository } from '../players/repository.ts';
import { toPlayer } from '../players/service.ts';
import { readTeams } from './reading.ts';
import type { TeamRow, TeamsRepository } from './repository.ts';
import type { NewTeam, Team, TeamChange, TeamDetail, TeamsReading } from './schemas.ts';

const matchColumns = ['home_team_id', 'away_team_id'];

export function toTeam(row: TeamRow): Team {
  return { id: row.id, groupId: row.groupId, names: { en: row.nameEn, es: row.nameEs } };
}

function missing(teamId: string): Error {
  return notFound('team.not_found', 'No team has this id.', { teamId });
}

function hasMatches(teamId: string): Error {
  return conflict('team.has_matches', 'This team has matches already.', { teamId });
}

async function unlessTaken<T>(write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (error) {
    if (breaksUnique(error, 'teams_season_id_name_en_key')) {
      throw conflict('team.exists', 'Another team of this season has the same English name.');
    }
    throw error;
  }
}

export function teamsService(
  repository: TeamsRepository,
  players: Pick<PlayersRepository, 'squadOf'>
) {
  async function needSeason(seasonId: string): Promise<void> {
    if (!(await repository.hasSeason(seasonId))) {
      throw notFound('season.not_found', 'No season has this id.', { seasonId });
    }
  }

  async function checkGroups(
    seasonId: string,
    named: readonly { readonly pointer: string; readonly groupId: string | null }[]
  ): Promise<void> {
    const groups = await repository.groupsOf(seasonId);
    const known = new Set<string | null>(
      groups.length === 0 ? [null] : groups.map((group) => group.id)
    );
    const errors = named
      .filter(({ groupId }) => !known.has(groupId))
      .map(
        ({ pointer }): FieldError => ({
          in: 'body',
          pointer,
          code: 'unknown_group',
          detail: 'is no group that the teams of this season start in',
        })
      );
    if (errors.length > 0) {
      throw invalidFields(errors);
    }
  }

  return {
    async get(teamId: string): Promise<TeamDetail> {
      const team = await repository.find(teamId);
      if (team === undefined) {
        throw missing(teamId);
      }
      const squad = await players.squadOf(teamId);
      return { ...toTeam(team), seasonId: team.seasonId, players: squad.map(toPlayer) };
    },
    async read(seasonId: string, text: string): Promise<TeamsReading> {
      await needSeason(seasonId);
      const [groups, teams] = await Promise.all([
        repository.groupsOf(seasonId),
        repository.teamsOf(seasonId),
      ]);
      return readTeams(text, { groups, teams: teams.map((team) => toTeam(team).names) });
    },
    async add(seasonId: string, teams: readonly NewTeam[]): Promise<Team[]> {
      await needSeason(seasonId);
      await checkGroups(
        seasonId,
        teams.map(({ groupId }, index) => ({ pointer: `/teams/${index}/groupId`, groupId }))
      );
      return (await unlessTaken(() => repository.add(seasonId, teams))).map(toTeam);
    },
    async update(teamId: string, change: TeamChange): Promise<Team> {
      const team = await repository.find(teamId);
      if (team === undefined) {
        throw missing(teamId);
      }
      if (change.groupId !== undefined) {
        await checkGroups(team.seasonId, [{ pointer: '/groupId', groupId: change.groupId }]);
      }
      const changed = await unlessTaken(() => repository.update(team, change));
      if (changed === undefined) {
        throw (await repository.find(teamId)) === undefined ? missing(teamId) : hasMatches(teamId);
      }
      return toTeam(changed);
    },
    async remove(teamId: string): Promise<void> {
      const team = await repository.find(teamId);
      try {
        if (team === undefined || !(await repository.remove(team))) {
          throw missing(teamId);
        }
      } catch (error) {
        throw matchColumns.some((column) => breaksReference(error, `matches_${column}_teams_id_fk`))
          ? hasMatches(teamId)
          : error;
      }
    },
  };
}
