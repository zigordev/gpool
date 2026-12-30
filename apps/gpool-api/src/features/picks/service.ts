import { conflict, notFound, type Page } from '@zigordev/api';
import { missingMatch } from '../matches/service.ts';
import { toTeam } from '../teams/service.ts';
import type {
  MatchForPick,
  Membership,
  PickedMatchRow,
  PickRow,
  PicksRepository,
  RoundRow,
} from './repository.ts';
import type {
  NewPick,
  Pick,
  PickedMatch,
  PoolRound,
  PoolRoundDetail,
  SavedPick,
} from './schemas.ts';
import { isSamePair } from './teams.ts';

function toRound({ round, current, openMatches, missingPicks }: RoundRow): PoolRound {
  return { ...round, current, openMatches, missingPicks };
}

function toPick({ homeGoals, awayGoals, updatedAt }: PickRow): Pick {
  return { home: homeGoals, away: awayGoals, updatedAt: updatedAt.toISOString() };
}

function toMatch({ id, kickOff, home, away, locksAt, open, pick }: PickedMatchRow): PickedMatch {
  return {
    id,
    kickOff: kickOff.toISOString(),
    homeTeam: home === null ? null : toTeam(home),
    awayTeam: away === null ? null : toTeam(away),
    locksAt: locksAt.toISOString(),
    open,
    pick: pick === null ? null : toPick(pick),
  };
}

function checkTakes(pick: NewPick, match: MatchForPick | undefined, matchId: string): void {
  if (match === undefined) {
    throw missingMatch(matchId);
  }
  if (!isSamePair(match, pick)) {
    throw conflict('match.teams_changed', 'This match is not between these two teams.', {
      matchId,
    });
  }
  if (!match.open) {
    throw conflict('pick.locked', 'This match takes no picks any more.', { matchId });
  }
}

export function picksService(repository: PicksRepository) {
  return {
    async rounds(membership: Membership): Promise<Page<PoolRound>> {
      return { items: (await repository.rounds(membership)).map(toRound) };
    },
    async round(membership: Membership, roundId: string): Promise<PoolRoundDetail> {
      const row = await repository.round(membership, roundId);
      if (row === undefined) {
        throw notFound('round.not_found', 'No round of this pool has this id.', { roundId });
      }
      const matches = await repository.matchesOf(roundId, row.memberId);
      return { ...toRound(row), asOf: row.asOf.toISOString(), matches: matches.map(toMatch) };
    },
    async save(membership: Membership, matchId: string, pick: NewPick): Promise<SavedPick> {
      const saved = await repository.save(pick, {
        ...membership,
        matchId,
        check: (match) => checkTakes(pick, match, matchId),
      });
      return { matchId, ...toPick(saved) };
    },
  };
}
