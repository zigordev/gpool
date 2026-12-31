import { conflict, notFound } from '@zigordev/api';
import type { Database } from '@zigordev/events';
import { asOfOneMoment } from '../../db/reading.ts';
import type { MatchRow } from '../matches/repository.ts';
import { missingMatch, toMatch } from '../matches/service.ts';
import type { Membership } from '../pools/membership.ts';
import { flawsInTree } from '../seasons/tree.ts';
import { toTeam } from '../teams/service.ts';
import {
  bracketRepository,
  type GroupForPick,
  type GroupPickRow,
  type MatchForPick,
  type PickRows,
  type TreeRows,
  type WinnerPickRow,
} from './repository.ts';
import type {
  BracketPicks,
  NewGroupPick,
  NewWinnerPick,
  PickedTree,
  SavedGroupPick,
  SavedWinnerPick,
} from './schemas.ts';

function toGroupPick({ teamIds, wildCard, updatedAt }: GroupPickRow) {
  return { teamIds, wildCard, updatedAt: updatedAt.toISOString() };
}

function toWinnerPick({ teamId, updatedAt }: WinnerPickRow) {
  return { teamId, updatedAt: updatedAt.toISOString() };
}

function hasBothSides({ match }: MatchRow): boolean {
  return (
    (match.homeOrigin ?? match.homeTeamId) !== null &&
    (match.awayOrigin ?? match.awayTeamId) !== null
  );
}

function isWhole({ groups, rounds, matches }: TreeRows): boolean {
  return (
    rounds.length > 0 &&
    groups.every(({ teams, teamCount }) => teams.length === teamCount) &&
    matches.every(hasBothSides) &&
    flawsInTree({ groups, rounds, matches: matches.map(({ match }) => match) }).length === 0
  );
}

function toTree(season: TreeRows, picks: PickRows): PickedTree {
  const inGroups = new Map(picks.groups.map((pick) => [pick.groupId, toGroupPick(pick)]));
  const winners = new Map(picks.winners.map((pick) => [pick.matchId, toWinnerPick(pick)]));
  return {
    groups: season.groups.map(({ id, name, teams }) => ({
      id,
      name: name as string,
      teams: teams.map(toTeam),
      pick: inGroups.get(id) ?? null,
    })),
    rounds: season.rounds.map(({ id, kind, position }) => ({
      id,
      kind,
      position,
      matches: season.matches
        .filter(({ match }) => match.roundId === id)
        .map((row) => {
          const { roundId, result, resultMissing, ...match } = toMatch(row);
          return { ...match, pick: winners.get(match.id) ?? null };
        }),
    })),
  };
}

async function readBracket(db: Database, membership: Membership): Promise<BracketPicks> {
  const repository = bracketRepository(db);
  const { memberId, seasonId, asOf, locksAt, open } = await repository.frame(membership);
  const season = await repository.tree(seasonId);
  const tree = isWhole(season) ? toTree(season, await repository.picks(memberId)) : null;
  return {
    asOf: asOf.toISOString(),
    locksAt: locksAt?.toISOString() ?? null,
    open: open && tree !== null,
    tree,
  };
}

function checkOpen({ open }: { readonly open: boolean }, poolId: string): void {
  if (!open) {
    throw conflict('bracket.locked', 'The brackets of this pool take no picks any more.', {
      poolId,
    });
  }
}

function teamsChanged(detail: string, params: Readonly<Record<string, string>>): Error {
  return conflict('bracket.teams_changed', detail, params);
}

export function bracketService(db: Database) {
  const repository = bracketRepository(db);

  function checkGroup(
    { poolId }: Membership,
    { groupId, teamIds }: Pick<SavedGroupPick, 'groupId' | 'teamIds'>,
    group: GroupForPick | undefined
  ): void {
    if (group === undefined) {
      throw notFound('group.not_found', 'No group of this pool has this id.', { groupId });
    }
    const isThere = teamIds.every((id) => id === null || group.teamIds.includes(id));
    if (!isThere || teamIds.length !== group.teamIds.length) {
      throw teamsChanged('These are not the teams of this group.', { groupId });
    }
    checkOpen(group, poolId);
  }

  function checkMatch(
    { poolId }: Membership,
    matchId: string,
    match: MatchForPick | undefined
  ): void {
    if (match === undefined) {
      throw missingMatch(matchId);
    }
    if (!match.takesTeam) {
      throw teamsChanged('This team does not take part.', { matchId });
    }
    checkOpen(match, poolId);
  }

  return {
    of(membership: Membership): Promise<BracketPicks> {
      return db.transaction((tx) => readBracket(tx, membership), asOfOneMoment);
    },
    async saveGroup(
      membership: Membership,
      groupId: string,
      pick: NewGroupPick
    ): Promise<SavedGroupPick> {
      const saved = await repository.saveGroup(pick, {
        ...membership,
        groupId,
        check: (group) => checkGroup(membership, { groupId, teamIds: pick.teamIds }, group),
      });
      return { groupId, ...toGroupPick(saved) };
    },
    async saveWinner(
      membership: Membership,
      matchId: string,
      pick: NewWinnerPick
    ): Promise<SavedWinnerPick> {
      const saved = await repository.saveWinner(pick, {
        ...membership,
        matchId,
        check: (match) => checkMatch(membership, matchId, match),
      });
      return { matchId, ...toWinnerPick(saved) };
    },
  };
}
