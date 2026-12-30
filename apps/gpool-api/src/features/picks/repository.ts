import type { Database } from '@zigordev/events';
import { and, asc, eq, sql } from 'drizzle-orm';
import { matches, poolMembers, pools, rounds, scorePicks, stages } from '../../db/schema.ts';
import { awayTeams, homeTeams } from '../matches/repository.ts';
import { tellPerson } from '../pools/live.ts';
import { holdMembership } from '../pools/membership.ts';
import { currentRound, isOpen, locksAt, missingPicks, openMatches } from './open.ts';
import type { NewPick } from './schemas.ts';
import type { MatchTeams } from './teams.ts';

export interface Membership {
  readonly poolId: string;
  readonly userId: string;
}

export interface MatchForPick extends MatchTeams {
  readonly open: boolean;
}

export interface Saving extends Membership {
  readonly matchId: string;
  readonly check: (match: MatchForPick | undefined) => void;
}

export function picksRepository(db: Database) {
  function roundRows({ poolId, userId }: Membership, roundId?: string) {
    return db
      .select({
        asOf: sql`now()`.mapWith(matches.kickOff),
        memberId: poolMembers.id,
        round: { id: rounds.id, kind: rounds.kind, position: rounds.position, stage: stages.kind },
        current: sql<boolean>`${rounds.id} is not distinct from ${currentRound(db, pools.seasonId)}`,
        openMatches: openMatches(db, rounds.id),
        missingPicks: missingPicks(db, rounds.id),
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

  return {
    rounds: async (membership: Membership) => roundRows(membership),
    async round(membership: Membership, roundId: string) {
      const [round] = await roundRows(membership, roundId);
      return round;
    },
    async matchesOf(roundId: string, memberId: string) {
      return db
        .select({
          id: matches.id,
          kickOff: matches.kickOff,
          home: homeTeams,
          away: awayTeams,
          locksAt: locksAt(matches),
          open: isOpen(matches),
          pick: scorePicks,
        })
        .from(matches)
        .leftJoin(homeTeams, eq(homeTeams.id, matches.homeTeamId))
        .leftJoin(awayTeams, eq(awayTeams.id, matches.awayTeamId))
        .leftJoin(
          scorePicks,
          and(eq(scorePicks.matchId, matches.id), eq(scorePicks.memberId, memberId))
        )
        .where(eq(matches.roundId, roundId))
        .orderBy(asc(matches.kickOff), asc(matches.id));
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
            open: isOpen(matches),
            homeTeamId: matches.homeTeamId,
            awayTeamId: matches.awayTeamId,
          })
          .from(matches)
          .innerJoin(rounds, eq(rounds.id, matches.roundId))
          .innerJoin(stages, eq(stages.id, rounds.stageId))
          .where(and(eq(matches.id, matchId), eq(stages.seasonId, member.seasonId)))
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
