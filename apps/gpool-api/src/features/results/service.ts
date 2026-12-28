import { conflict, invalidFields, notFound } from '@zigordev/api';
import type { Database } from '@zigordev/events';
import type { MatchDetail } from '../matches/schemas.ts';
import type { ResultRow, ResultsRepository } from './repository.ts';
import { flawsOf } from './rules.ts';
import type { Result } from './schemas.ts';

export interface MatchData {
  readonly matchOf: (matchId: string) => Promise<MatchDetail>;
  readonly teamOf: (playerId: string) => Promise<string | undefined>;
}

function scoreOf(home: number | null, away: number | null): Result['shootOut'] {
  return home === null || away === null ? null : { home, away };
}

export function toResult(row: ResultRow): Result {
  return {
    afterNinetyMinutes: { home: row.homeGoals, away: row.awayGoals },
    afterExtraTime: scoreOf(row.homeGoalsAfterExtraTime, row.awayGoalsAfterExtraTime),
    shootOut: scoreOf(row.homeShootOut, row.awayShootOut),
    bestPlayerId: row.bestPlayerId,
  };
}

async function checked(matchId: string, result: Result, data: MatchData): Promise<Result> {
  const { stage, kickOff, homeTeam, awayTeam } = await data.matchOf(matchId);
  if (homeTeam === null || awayTeam === null) {
    throw conflict('match.teams_unknown', 'This match needs both of its teams first.', {
      matchId,
    });
  }
  if (Date.parse(kickOff) > Date.now()) {
    throw conflict('match.not_started', 'This match has not started yet.', { matchId });
  }
  const flaws = flawsOf(result, stage);
  const { bestPlayerId } = result;
  const team = bestPlayerId === null ? homeTeam.id : await data.teamOf(bestPlayerId);
  if (team !== homeTeam.id && team !== awayTeam.id) {
    flaws.push({
      in: 'body',
      pointer: '/bestPlayerId',
      code: 'unknown_player',
      detail: 'plays in neither of the two teams',
    });
  }
  if (flaws.length > 0) {
    throw invalidFields(flaws);
  }
  return result;
}

export function resultsService(
  repository: ResultsRepository,
  dataOf: (tx?: Database) => MatchData
) {
  return {
    async save(matchId: string, result: Result): Promise<Result> {
      const { seasonId } = await dataOf().matchOf(matchId);
      const saved = await repository.save(seasonId, matchId, (tx) =>
        checked(matchId, result, dataOf(tx))
      );
      return toResult(saved);
    },
    async remove(matchId: string): Promise<void> {
      const { seasonId } = await dataOf().matchOf(matchId);
      if (!(await repository.remove(seasonId, matchId))) {
        throw notFound('result.not_found', 'This match has no result.', { matchId });
      }
    },
  };
}
