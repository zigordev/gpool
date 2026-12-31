import type { Database } from '@zigordev/events';
import { and, asc, eq, isNotNull, sql } from 'drizzle-orm';
import {
  groupPicks,
  groups,
  matches,
  poolMembers,
  pools,
  rounds,
  stages,
  teams,
  winnerPicks,
} from '../../db/schema.ts';
import { knockoutMatches } from '../matches/repository.ts';
import { bracketLocksAt, isBracketOpen } from '../picks/open.ts';
import { tellPerson } from '../pools/live.ts';
import { holdMembership, type Membership, membershipIn } from '../pools/membership.ts';
import type { NewGroupPick, NewWinnerPick } from './schemas.ts';

export interface GroupForPick {
  readonly open: boolean;
  readonly teamIds: readonly string[];
}

export interface MatchForPick {
  readonly open: boolean;
  readonly takesTeam: boolean;
}

export interface SavingGroup extends Membership {
  readonly groupId: string;
  readonly check: (group: GroupForPick | undefined) => void;
}

export interface SavingWinner extends Membership {
  readonly matchId: string;
  readonly check: (match: MatchForPick | undefined) => void;
}

const asOf = sql`now()`.mapWith(matches.kickOff);

export function bracketRepository(db: Database) {
  return {
    async frame({ poolId, userId }: Membership) {
      const { id: memberId } = await membershipIn(db, poolId, userId);
      const [frame] = await db
        .select({
          memberId: poolMembers.id,
          seasonId: pools.seasonId,
          asOf,
          locksAt: bracketLocksAt(db, pools),
          open: isBracketOpen(db, pools),
        })
        .from(poolMembers)
        .innerJoin(pools, eq(pools.id, poolMembers.poolId))
        .where(eq(poolMembers.id, memberId));
      return frame as NonNullable<typeof frame>;
    },
    async tree(seasonId: string) {
      const ofSeason = eq(stages.seasonId, seasonId);
      const named = await db
        .select({ group: groups })
        .from(groups)
        .innerJoin(stages, eq(stages.id, groups.stageId))
        .where(and(ofSeason, isNotNull(groups.name)))
        .orderBy(asc(stages.position), asc(groups.position));
      const inSeason = await db
        .select()
        .from(teams)
        .where(eq(teams.seasonId, seasonId))
        .orderBy(asc(teams.id));
      const inKnockout = await db
        .select({ round: rounds })
        .from(rounds)
        .innerJoin(stages, eq(stages.id, rounds.stageId))
        .where(and(ofSeason, eq(stages.kind, 'knockout')))
        .orderBy(asc(stages.position), asc(rounds.position));
      return {
        groups: named.map(({ group }) => ({
          ...group,
          teams: inSeason.filter(({ groupId }) => groupId === group.id),
        })),
        rounds: inKnockout.map(({ round }) => round),
        matches: await knockoutMatches(db, seasonId),
      };
    },
    async picks(memberId: string) {
      return {
        groups: await db.select().from(groupPicks).where(eq(groupPicks.memberId, memberId)),
        winners: await db.select().from(winnerPicks).where(eq(winnerPicks.memberId, memberId)),
      };
    },
    async saveGroup(
      { teamIds, wildCard }: NewGroupPick,
      { poolId, userId, groupId, check }: SavingGroup
    ): Promise<GroupPickRow> {
      return db.transaction(async (tx) => {
        const member = await holdMembership(tx, poolId, userId);
        const [group] = await tx
          .select({ open: isBracketOpen(tx, pools) })
          .from(groups)
          .innerJoin(stages, eq(stages.id, groups.stageId))
          .innerJoin(pools, and(eq(pools.id, poolId), eq(pools.seasonId, stages.seasonId)))
          .where(and(eq(groups.id, groupId), isNotNull(groups.name)));
        const inGroup = await tx
          .select({ id: teams.id })
          .from(teams)
          .where(eq(teams.groupId, groupId));
        check(group && { ...group, teamIds: inGroup.map(({ id }) => id) });
        const [saved] = await tx
          .insert(groupPicks)
          .values({ memberId: member.id, groupId, teamIds, wildCard })
          .onConflictDoUpdate({
            target: [groupPicks.memberId, groupPicks.groupId],
            set: { teamIds, wildCard, updatedAt: sql`now()` },
          })
          .returning();
        await tellPerson(tx, userId, 'picks.updated', poolId);
        return saved as GroupPickRow;
      });
    },
    async saveWinner(
      { teamId }: NewWinnerPick,
      { poolId, userId, matchId, check }: SavingWinner
    ): Promise<WinnerPickRow> {
      return db.transaction(async (tx) => {
        const member = await holdMembership(tx, poolId, userId);
        const [match] = await tx
          .select({ open: isBracketOpen(tx, pools) })
          .from(matches)
          .innerJoin(rounds, eq(rounds.id, matches.roundId))
          .innerJoin(stages, and(eq(stages.id, rounds.stageId), eq(stages.kind, 'knockout')))
          .innerJoin(pools, and(eq(pools.id, poolId), eq(pools.seasonId, stages.seasonId)))
          .where(eq(matches.id, matchId))
          .for('key share', { of: matches });
        const inSeason = await tx
          .select({ id: teams.id })
          .from(teams)
          .innerJoin(pools, and(eq(pools.id, poolId), eq(pools.seasonId, teams.seasonId)))
          .where(eq(teams.id, teamId))
          .for('key share', { of: teams });
        check(match && { ...match, takesTeam: inSeason.length > 0 });
        const [saved] = await tx
          .insert(winnerPicks)
          .values({ memberId: member.id, matchId, teamId })
          .onConflictDoUpdate({
            target: [winnerPicks.memberId, winnerPicks.matchId],
            set: { teamId, updatedAt: sql`now()` },
          })
          .returning();
        await tellPerson(tx, userId, 'picks.updated', poolId);
        return saved as WinnerPickRow;
      });
    },
  };
}

export type BracketRepository = ReturnType<typeof bracketRepository>;
export type GroupPickRow = typeof groupPicks.$inferSelect;
export type WinnerPickRow = typeof winnerPicks.$inferSelect;
export type TreeRows = Awaited<ReturnType<BracketRepository['tree']>>;
export type PickRows = Awaited<ReturnType<BracketRepository['picks']>>;
