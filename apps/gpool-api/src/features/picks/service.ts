import { conflict, notFound, type Page } from '@zigordev/api';
import type { BracketLine } from '../bracket/schemas.ts';
import { missingMatch } from '../matches/service.ts';
import { type Membership, noMember } from '../pools/membership.ts';
import { toResult } from '../results/service.ts';
import { toTeam } from '../teams/service.ts';
import type {
  BracketLineRow,
  MatchForPick,
  MemberPickRow,
  PickedMatchRow,
  Picker,
  PickRow,
  PicksRepository,
  RoundRow,
} from './repository.ts';
import type {
  MatchOfRound,
  MemberPick,
  NewPick,
  Pick,
  PickedMatch,
  PoolMatch,
  PoolRound,
  PoolRoundDetail,
  SavedPick,
} from './schemas.ts';
import { isSamePair } from './teams.ts';

function toRound(row: RoundRow): PoolRound {
  const { round, current, due, nearest, knownMatches, openMatches, missingPicks } = row;
  return { ...round, current, due, nearest, knownMatches, openMatches, missingPicks };
}

function toPick({ homeGoals, awayGoals, updatedAt }: PickRow): Pick {
  return { home: homeGoals, away: awayGoals, updatedAt: updatedAt.toISOString() };
}

function toBracketLine({ team, ...line }: BracketLineRow): BracketLine {
  return { ...line, team: toTeam(team) };
}

function toMatch(row: PickedMatchRow): PickedMatch {
  const { id, number, kickOff, home, away, result, locksAt, open, pick, earned } = row;
  return {
    id,
    number,
    kickOff: kickOff.toISOString(),
    homeTeam: home === null ? null : toTeam(home),
    awayTeam: away === null ? null : toTeam(away),
    homeOrigin: row.homeOrigin,
    awayOrigin: row.awayOrigin,
    result: result === null ? null : toResult(result),
    locksAt: locksAt.toISOString(),
    open,
    pick: pick === null ? null : toPick(pick),
    earned,
  };
}

function toMatchOf({ you }: Picker, row: PickedMatchRow): MatchOfRound {
  const match = toMatch(row);
  return you || match.pick === null
    ? match
    : { ...match, pick: { ...match.pick, updatedAt: null } };
}

function toMemberPick({ pick, earned, ...member }: MemberPickRow): MemberPick {
  return {
    ...member,
    pick: pick === null ? null : { home: pick.homeGoals, away: pick.awayGoals },
    earned,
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
  async function pickerOf(membership: Membership, memberId: string): Promise<Picker> {
    const picker = await repository.picker(membership, memberId);
    if (picker === undefined) {
      throw noMember(memberId);
    }
    return picker;
  }

  return {
    async rounds(membership: Membership): Promise<Page<PoolRound>> {
      return { items: (await repository.rounds(membership)).map(toRound) };
    },
    async round(
      membership: Membership,
      roundId: string,
      memberId?: string
    ): Promise<PoolRoundDetail> {
      const row = await repository.round(membership, roundId);
      if (row === undefined) {
        throw notFound('round.not_found', 'No round of this pool has this id.', { roundId });
      }
      const picker =
        memberId === undefined
          ? { id: row.memberId, you: true, poolId: membership.poolId }
          : await pickerOf(membership, memberId);
      const matches = await repository.matchesOf(roundId, picker);
      const lines = await repository.bracketLinesOf(roundId, picker);
      return {
        ...toRound(row),
        asOf: row.asOf.toISOString(),
        matches: matches.map((match) => toMatchOf(picker, match)),
        bracket: lines.map(toBracketLine),
      };
    },
    async match(membership: Membership, matchId: string): Promise<PoolMatch> {
      const row = await repository.match(membership, matchId);
      if (row === undefined) {
        throw missingMatch(matchId);
      }
      const picks = await repository.lockedPicks(membership, matchId);
      return {
        ...toMatch(row),
        asOf: row.asOf.toISOString(),
        round: row.round,
        picks: picks.length === 0 ? null : picks.map(toMemberPick),
      };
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
