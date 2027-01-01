import type { BracketPicks, TournamentTree } from 'gpool-bracket';
import type { MatchRow } from '../matches/repository.ts';
import type { KnockoutRound } from '../scoring/bracket-lines.ts';
import { flawsInTree } from '../seasons/tree.ts';
import type { PickRows, TreeRows } from './repository.ts';

function hasBothSides({ match }: MatchRow): boolean {
  return (
    (match.homeOrigin ?? match.homeTeamId) !== null &&
    (match.awayOrigin ?? match.awayTeamId) !== null
  );
}

function winnerOf({ match, result }: MatchRow): string | null {
  if (result === null) {
    return null;
  }
  const home = result.homeGoalsAfterExtraTime ?? result.homeGoals;
  const away = result.awayGoalsAfterExtraTime ?? result.awayGoals;
  const lead = home - away || (result.homeShootOut ?? 0) - (result.awayShootOut ?? 0);
  return lead > 0 ? match.homeTeamId : match.awayTeamId;
}

export function isWhole({ groups, rounds, matches }: TreeRows): boolean {
  return (
    rounds.length > 0 &&
    groups.every(({ teams, teamCount }) => teams.length === teamCount) &&
    matches.every(hasBothSides) &&
    flawsInTree({ groups, rounds, matches: matches.map(({ match }) => match) }).length === 0
  );
}

export function knockoutOf({ rounds, matches }: TreeRows): KnockoutRound[] {
  return rounds.map(({ id, kind }) => ({
    kind,
    matches: matches
      .filter(({ match }) => match.roundId === id)
      .map((row) => ({ ...row.match, winnerId: winnerOf(row) })),
  }));
}

export function tournamentOf({ groups, rounds, matches }: TreeRows): TournamentTree {
  return {
    groups: groups.map(({ id, name, teams }) => ({
      id,
      name,
      teamIds: teams.map((team) => team.id),
    })),
    matches: rounds.flatMap(({ id }) =>
      matches.map(({ match }) => match).filter(({ roundId }) => roundId === id)
    ),
  };
}

export function picksByMember({ groups, winners }: PickRows): Map<string, BracketPicks> {
  const inGroups = Map.groupBy(groups, ({ memberId }) => memberId);
  const ofWinners = Map.groupBy(winners, ({ memberId }) => memberId);
  const memberIds = new Set([...inGroups.keys(), ...ofWinners.keys()]);
  return new Map(
    [...memberIds].map((memberId) => [
      memberId,
      {
        groups: new Map(inGroups.get(memberId)?.map((pick) => [pick.groupId, pick])),
        winners: new Map(ofWinners.get(memberId)?.map((pick) => [pick.matchId, pick.teamId])),
      },
    ])
  );
}
