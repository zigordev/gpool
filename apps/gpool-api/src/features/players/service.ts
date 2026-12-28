import { conflict, notFound } from '@zigordev/api';
import { breaksReference, breaksUnique } from '../../db/errors.ts';
import { readPlayers } from './reading.ts';
import type { PlayerRow, PlayersRepository } from './repository.ts';
import type { NewPlayer, Player, PlayerChange, PlayersReading } from './schemas.ts';

export function toPlayer(row: PlayerRow): Player {
  return { id: row.id, name: row.name, position: row.position, shirtNumber: row.shirtNumber };
}

function missing(playerId: string): Error {
  return notFound('player.not_found', 'No player has this id.', { playerId });
}

function missingTeam(teamId: string): Error {
  return notFound('team.not_found', 'No team has this id.', { teamId });
}

async function unlessTaken<T>(write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (error) {
    if (breaksUnique(error, 'players_team_id_name_key')) {
      throw conflict('player.exists', 'Another player of this team has this name.');
    }
    if (breaksUnique(error, 'players_team_id_shirt_number_key')) {
      throw conflict('player.number_taken', 'Another player of this team wears this number.');
    }
    throw error;
  }
}

async function unlessNamed<T>(remove: () => Promise<T>): Promise<T> {
  try {
    return await remove();
  } catch (error) {
    if (breaksReference(error, 'results_best_player_id_players_id_fk')) {
      throw conflict('player.in_results', 'This player is the best player of a match.');
    }
    throw error;
  }
}

export function playersService(repository: PlayersRepository) {
  return {
    async read(teamId: string, text: string): Promise<PlayersReading> {
      if (!(await repository.hasTeam(teamId))) {
        throw missingTeam(teamId);
      }
      return readPlayers(text, await repository.squadOf(teamId));
    },
    async add(teamId: string, players: readonly NewPlayer[]): Promise<Player[]> {
      const added = await unlessTaken(() => repository.add(teamId, players));
      if (added === undefined) {
        throw missingTeam(teamId);
      }
      return added.map(toPlayer);
    },
    async update(playerId: string, change: PlayerChange): Promise<Player> {
      const changed = await unlessTaken(() => repository.update(playerId, change));
      if (changed === undefined) {
        throw missing(playerId);
      }
      return toPlayer(changed);
    },
    async remove(playerId: string): Promise<void> {
      if (!(await unlessNamed(() => repository.remove(playerId)))) {
        throw missing(playerId);
      }
    },
  };
}
