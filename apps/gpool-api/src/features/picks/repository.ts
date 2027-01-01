import type { Database } from '@zigordev/events';
import { and, asc, desc, eq, isNull, sql } from 'drizzle-orm';
import {
  ledgerLines,
  matches,
  poolMembers,
  pools,
  results,
  rounds,
  scorePicks,
  stages,
  teams,
  users,
} from '../../db/schema.ts';
import { awayTeams, homeTeams } from '../matches/repository.ts';
import { tellPerson } from '../pools/live.ts';
import { holdMembership, type Membership, membershipIn, theMember } from '../pools/membership.ts';
import { memberRows } from '../pools/repository.ts';
import type { BracketRule } from '../scoring/bracket-lines.ts';
import type { MatchScoreRule } from '../scoring/match-scores.ts';
import {
  currentRound,
  hasLocked,
  isDue,
  isOpen,
  knownMatches,
  locksAt,
  missingPicks,
  nearestRound,
  openMatches,
} from './open.ts';
import type { NewPick } from './schemas.ts';
import type { MatchTeams } from './teams.ts';

export interface Picker {
  readonly id: string;
  readonly you: boolean;
  readonly poolId: string;
}

export interface MatchForPick extends MatchTeams {
  readonly open: boolean;
}

export interface Saving extends Membership {
  readonly matchId: string;
  readonly check: (match: MatchForPick | undefined) => void;
}

const asOf = sql`now()`.mapWith(matches.kickOff);
const scoreLine = {
  rule: sql<MatchScoreRule>`${ledgerLines.rule}`,
  points: ledgerLines.points,
};
const theRound = {
  id: rounds.id,
  kind: rounds.kind,
  position: rounds.position,
  stage: stages.kind,
};

export function picksRepository(db: Database) {
  function roundRows({ poolId, userId }: Membership, roundId?: string) {
    return db
      .select({
        asOf,
        memberId: poolMembers.id,
        round: theRound,
        current: sql<boolean>`${rounds.id} is not distinct from ${currentRound(db, pools)}`,
        due: isDue(db, rounds.id, pools),
        nearest: sql<boolean>`${rounds.id} is not distinct from ${nearestRound(db, pools.seasonId)}`,
        knownMatches: knownMatches(db, rounds.id),
        openMatches: openMatches(db, rounds.id, pools),
        missingPicks: missingPicks(db, eq(matches.roundId, rounds.id), pools),
      })
      .from(poolMembers)
      .innerJoin(pools, eq(pools.id, poolMembers.poolId))
      .innerJoin(stages, eq(stages.seasonId, pools.seasonId))
      .innerJoin(rounds, eq(rounds.stageId, stages.id))
      .where(
        and(
          eq(poolMembers.poolId, poolId),
          eq(poolMembers.userId, userId),
          roundId === undefined ? undefined : eq(rounds.id, roundId)
        )
      )
      .orderBy(asc(stages.position), asc(rounds.position));
  }

  function matchRows({ id: memberId, you, poolId }: Picker) {
    const visible = you ? undefined : hasLocked(matches, pools);
    return db
      .select({
        asOf,
        round: theRound,
        id: matches.id,
        number: matches.number,
        kickOff: matches.kickOff,
        home: homeTeams,
        away: awayTeams,
        homeOrigin: matches.homeOrigin,
        awayOrigin: matches.awayOrigin,
        result: results,
        locksAt: locksAt(matches, pools),
        open: isOpen(matches, pools),
        pick: scorePicks,
        earned: scoreLine,
      })
      .from(matches)
      .innerJoin(rounds, eq(rounds.id, matches.roundId))
      .innerJoin(stages, eq(stages.id, rounds.stageId))
      .innerJoin(pools, and(eq(pools.id, poolId), eq(pools.seasonId, stages.seasonId)))
      .leftJoin(homeTeams, eq(homeTeams.id, matches.homeTeamId))
      .leftJoin(awayTeams, eq(awayTeams.id, matches.awayTeamId))
      .leftJoin(results, eq(results.matchId, matches.id))
      .leftJoin(
        scorePicks,
        and(eq(scorePicks.matchId, matches.id), eq(scorePicks.memberId, memberId), visible)
      )
      .leftJoin(
        ledgerLines,
        and(
          eq(ledgerLines.matchId, matches.id),
          eq(ledgerLines.memberId, memberId),
          isNull(ledgerLines.teamId),
          visible
        )
      );
  }

  return {
    rounds: async (membership: Membership) => roundRows(membership),
    async round(membership: Membership, roundId: string) {
      const [round] = await roundRows(membership, roundId);
      return round;
    },
    async picker({ poolId, userId }: Membership, memberId: string): Promise<Picker | undefined> {
      const [member] = await memberRows(db, userId).where(theMember({ poolId, memberId }));
      return member && { id: member.id, you: member.you, poolId };
    },
    async matchesOf(roundId: string, picker: Picker) {
      return matchRows(picker)
        .where(eq(matches.roundId, roundId))
        .orderBy(asc(matches.kickOff), asc(matches.id));
    },
    async bracketLinesOf(roundId: string, { id: memberId }: Picker) {
      return db
        .select({
          matchId: ledgerLines.matchId,
          team: teams,
          rule: sql<BracketRule>`${ledgerLines.rule}`,
          points: ledgerLines.points,
        })
        .from(ledgerLines)
        .innerJoin(teams, eq(teams.id, ledgerLines.teamId))
        .innerJoin(matches, eq(matches.id, ledgerLines.matchId))
        .where(and(eq(ledgerLines.memberId, memberId), eq(matches.roundId, roundId)))
        .orderBy(asc(matches.kickOff), asc(matches.id), desc(ledgerLines.points), asc(teams.id));
    },
    async match({ poolId, userId }: Membership, matchId: string) {
      const member = await membershipIn(db, poolId, userId);
      const [match] = await matchRows({ id: member.id, you: true, poolId }).where(
        eq(matches.id, matchId)
      );
      return match;
    },
    async lockedPicks({ poolId, userId }: Membership, matchId: string) {
      return db
        .select({
          id: poolMembers.id,
          name: users.name,
          you: sql<boolean>`${poolMembers.userId} = ${userId}`,
          pick: scorePicks,
          earned: scoreLine,
        })
        .from(matches)
        .innerJoin(pools, eq(pools.id, poolId))
        .innerJoin(poolMembers, eq(poolMembers.poolId, pools.id))
        .innerJoin(users, eq(users.id, poolMembers.userId))
        .leftJoin(
          scorePicks,
          and(eq(scorePicks.matchId, matches.id), eq(scorePicks.memberId, poolMembers.id))
        )
        .leftJoin(
          ledgerLines,
          and(
            eq(ledgerLines.matchId, matches.id),
            eq(ledgerLines.memberId, poolMembers.id),
            isNull(ledgerLines.teamId)
          )
        )
        .where(and(eq(matches.id, matchId), hasLocked(matches, pools)))
        .orderBy(
          desc(sql`coalesce(${ledgerLines.points}, 0)`),
          asc(isNull(scorePicks.id)),
          asc(poolMembers.createdAt),
          asc(poolMembers.id)
        );
    },
    async save(
      { home, away }: NewPick,
      { poolId, userId, matchId, check }: Saving
    ): Promise<PickRow> {
      const goals = { homeGoals: home, awayGoals: away };
      return db.transaction(async (tx) => {
        const member = await holdMembership(tx, poolId, userId);
        const [match] = await tx
          .select({
            open: isOpen(matches, pools),
            homeTeamId: matches.homeTeamId,
            awayTeamId: matches.awayTeamId,
          })
          .from(matches)
          .innerJoin(rounds, eq(rounds.id, matches.roundId))
          .innerJoin(stages, eq(stages.id, rounds.stageId))
          .innerJoin(pools, and(eq(pools.id, poolId), eq(pools.seasonId, stages.seasonId)))
          .where(eq(matches.id, matchId))
          .for('share', { of: matches });
        check(match);
        const [saved] = await tx
          .insert(scorePicks)
          .values({ memberId: member.id, matchId, ...goals })
          .onConflictDoUpdate({
            target: [scorePicks.memberId, scorePicks.matchId],
            set: { ...goals, updatedAt: sql`now()` },
          })
          .returning();
        await tellPerson(tx, userId, 'picks.updated', poolId);
        return saved as PickRow;
      });
    },
  };
}

export type PickRow = typeof scorePicks.$inferSelect;
export type PicksRepository = ReturnType<typeof picksRepository>;
export type RoundRow = Awaited<ReturnType<PicksRepository['rounds']>>[number];
export type PickedMatchRow = Awaited<ReturnType<PicksRepository['matchesOf']>>[number];
export type MemberPickRow = Awaited<ReturnType<PicksRepository['lockedPicks']>>[number];
export type BracketLineRow = Awaited<ReturnType<PicksRepository['bracketLinesOf']>>[number];
