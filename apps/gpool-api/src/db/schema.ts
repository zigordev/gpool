import { users } from '@zigordev/auth/drizzle';
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  jsonb,
  pgTable,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import type { PicksLock } from '../features/picks/lock.ts';
import type { Rules, RulesChange } from '../features/rules/schemas.ts';

export const devicePlatforms = ['android', 'ios'] as const;

export const devices = pgTable(
  'devices',
  {
    id: uuid().primaryKey().default(sql`uuidv7()`),
    ownerId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    token: text().notNull().unique(),
    platform: text({ enum: devicePlatforms }).notNull(),
    createdAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (table) => [
    check('devices_platform_known', sql`${table.platform} in ('android', 'ios')`),
    index('devices_owner_id_idx').on(table.ownerId),
  ]
);

export const competitions = pgTable(
  'competitions',
  {
    id: uuid().primaryKey().default(sql`uuidv7()`),
    nameEn: text().notNull(),
    nameEs: text().notNull(),
    createdAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('competitions_name_en_key').on(sql`lower(${table.nameEn})`)]
);

export const seasons = pgTable(
  'seasons',
  {
    id: uuid().primaryKey().default(sql`uuidv7()`),
    competitionId: uuid()
      .notNull()
      .references(() => competitions.id),
    name: text().notNull(),
    teamCount: smallint().notNull(),
    createdAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('seasons_competition_id_name_key').on(
      table.competitionId,
      sql`lower(${table.name})`
    ),
  ]
);

export const stageKinds = ['table', 'knockout'] as const;

export const stages = pgTable(
  'stages',
  {
    id: uuid().primaryKey().default(sql`uuidv7()`),
    seasonId: uuid()
      .notNull()
      .references(() => seasons.id, { onDelete: 'cascade' }),
    position: smallint().notNull(),
    kind: text({ enum: stageKinds }).notNull(),
    createdAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (table) => [
    check('stages_kind_known', sql`${table.kind} in ('table', 'knockout')`),
    unique('stages_season_id_position_key').on(table.seasonId, table.position),
  ]
);

export const roundKinds = [
  'matchday',
  'round_of_32',
  'round_of_16',
  'quarter_finals',
  'semi_finals',
  'third_place',
  'final',
] as const;

export const rounds = pgTable(
  'rounds',
  {
    id: uuid().primaryKey().default(sql`uuidv7()`),
    stageId: uuid()
      .notNull()
      .references(() => stages.id, { onDelete: 'cascade' }),
    position: smallint().notNull(),
    kind: text({ enum: roundKinds }).notNull(),
    matchCount: smallint().notNull(),
    createdAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (table) => [
    check(
      'rounds_kind_known',
      sql`${table.kind} in ('matchday', 'round_of_32', 'round_of_16', 'quarter_finals', 'semi_finals', 'third_place', 'final')`
    ),
    unique('rounds_stage_id_position_key').on(table.stageId, table.position),
  ]
);

export const groups = pgTable(
  'groups',
  {
    id: uuid().primaryKey().default(sql`uuidv7()`),
    stageId: uuid()
      .notNull()
      .references(() => stages.id, { onDelete: 'cascade' }),
    position: smallint().notNull(),
    name: text(),
    teamCount: smallint().notNull(),
    createdAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (table) => [unique('groups_stage_id_position_key').on(table.stageId, table.position)]
);

export const teams = pgTable(
  'teams',
  {
    id: uuid().primaryKey().default(sql`uuidv7()`),
    seasonId: uuid()
      .notNull()
      .references(() => seasons.id, { onDelete: 'cascade' }),
    groupId: uuid().references(() => groups.id, { onDelete: 'set null' }),
    nameEn: text().notNull(),
    nameEs: text().notNull(),
    createdAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('teams_season_id_name_en_key').on(table.seasonId, sql`lower(${table.nameEn})`),
    index('teams_group_id_idx').on(table.groupId),
  ]
);

export const playerPositions = ['goalkeeper', 'defender', 'midfielder', 'forward'] as const;

export const players = pgTable(
  'players',
  {
    id: uuid().primaryKey().default(sql`uuidv7()`),
    teamId: uuid()
      .notNull()
      .references(() => teams.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    position: text({ enum: playerPositions }).notNull(),
    shirtNumber: smallint(),
    createdAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (table) => [
    check(
      'players_position_known',
      sql`${table.position} in ('goalkeeper', 'defender', 'midfielder', 'forward')`
    ),
    uniqueIndex('players_team_id_name_key').on(table.teamId, sql`lower(${table.name})`),
    unique('players_team_id_shirt_number_key').on(table.teamId, table.shirtNumber),
  ]
);

const originSigns = sql.raw(`'^([1-9][A-Z]{1,26}|[WL][1-9][0-9]{0,2})$'`);

export const matches = pgTable(
  'matches',
  {
    id: uuid().primaryKey().default(sql`uuidv7()`),
    roundId: uuid()
      .notNull()
      .references(() => rounds.id, { onDelete: 'cascade' }),
    homeTeamId: uuid().references(() => teams.id),
    awayTeamId: uuid().references(() => teams.id),
    kickOff: timestamp({ withTimezone: true, precision: 3 }).notNull(),
    number: smallint(),
    homeOrigin: text(),
    awayOrigin: text(),
    createdAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (table) => [
    check('matches_teams_differ', sql`${table.homeTeamId} <> ${table.awayTeamId}`),
    check('matches_number_possible', sql`${table.number} between 1 and 999`),
    check('matches_home_origin_known', sql`${table.homeOrigin} ~ ${originSigns}`),
    check('matches_away_origin_known', sql`${table.awayOrigin} ~ ${originSigns}`),
    index('matches_round_id_idx').on(table.roundId),
    index('matches_home_team_id_idx').on(table.homeTeamId),
    index('matches_away_team_id_idx').on(table.awayTeamId),
  ]
);

export const results = pgTable(
  'results',
  {
    id: uuid().primaryKey().default(sql`uuidv7()`),
    matchId: uuid()
      .notNull()
      .references(() => matches.id, { onDelete: 'cascade' }),
    homeGoals: smallint().notNull(),
    awayGoals: smallint().notNull(),
    homeGoalsAfterExtraTime: smallint(),
    awayGoalsAfterExtraTime: smallint(),
    homeShootOut: smallint(),
    awayShootOut: smallint(),
    bestPlayerId: uuid().references(() => players.id),
    createdAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (table) => [
    check(
      'results_goals_counted',
      sql`least(${table.homeGoals}, ${table.awayGoals}, ${table.homeGoalsAfterExtraTime}, ${table.awayGoalsAfterExtraTime}, ${table.homeShootOut}, ${table.awayShootOut}) >= 0`
    ),
    check(
      'results_extra_time_whole',
      sql`num_nulls(${table.homeGoalsAfterExtraTime}, ${table.awayGoalsAfterExtraTime}) in (0, 2)`
    ),
    check(
      'results_shoot_out_whole',
      sql`num_nulls(${table.homeShootOut}, ${table.awayShootOut}) in (0, 2)`
    ),
    check('results_shoot_out_decided', sql`${table.homeShootOut} <> ${table.awayShootOut}`),
    unique('results_match_id_key').on(table.matchId),
    index('results_best_player_id_idx').on(table.bestPlayerId),
  ]
);

export const poolJoining = ['at_once', 'after_approval'] as const;

export const lockRules = ['kick_off', 'round_start', 'date'] as const;

export const pools = pgTable(
  'pools',
  {
    id: uuid().primaryKey().default(sql`uuidv7()`),
    shortId: text().notNull(),
    name: text().notNull(),
    seasonId: uuid()
      .notNull()
      .references(() => seasons.id),
    inviteCode: text().notNull().default(sql`replace(gen_random_uuid()::text, '-', '')`),
    joining: text({ enum: poolJoining }).notNull().default('at_once'),
    rules: jsonb()
      .$type<Rules>()
      .notNull()
      .default({ matchScores: { exactScore: 10, goalDifference: 0, outcome: 5 } }),
    memberLimit: smallint().notNull().default(200),
    picksLock: text({ enum: lockRules }).notNull().default('kick_off'),
    picksLockAt: timestamp({ withTimezone: true, precision: 3 }),
    note: text(),
    noteBy: uuid().references(() => users.id, { onDelete: 'set null' }),
    noteAt: timestamp({ withTimezone: true, precision: 3 }),
    createdAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (table) => [
    check('pools_joining_known', sql`${table.joining} in ('at_once', 'after_approval')`),
    check('pools_member_limit_possible', sql`${table.memberLimit} between 2 and 200`),
    check('pools_picks_lock_known', sql`${table.picksLock} in ('kick_off', 'round_start', 'date')`),
    check(
      'pools_picks_lock_whole',
      sql`(${table.picksLock} = 'date') = (${table.picksLockAt} is not null)`
    ),
    check(
      'pools_note_whole',
      sql`num_nulls(${table.note}, ${table.noteAt}) in (0, 2) and (${table.note} is not null or ${table.noteBy} is null)`
    ),
    unique('pools_short_id_key').on(table.shortId),
    unique('pools_invite_code_key').on(table.inviteCode),
    index('pools_season_id_idx').on(table.seasonId),
    index('pools_note_by_idx').on(table.noteBy),
  ]
);

export const roundLocks = pgTable(
  'round_locks',
  {
    id: uuid().primaryKey().default(sql`uuidv7()`),
    poolId: uuid()
      .notNull()
      .references(() => pools.id, { onDelete: 'cascade' }),
    roundId: uuid()
      .notNull()
      .references(() => rounds.id, { onDelete: 'cascade' }),
    picksLock: text({ enum: lockRules }).notNull(),
    picksLockAt: timestamp({ withTimezone: true, precision: 3 }),
    createdAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (table) => [
    check(
      'round_locks_picks_lock_known',
      sql`${table.picksLock} in ('kick_off', 'round_start', 'date')`
    ),
    check(
      'round_locks_picks_lock_whole',
      sql`(${table.picksLock} = 'date') = (${table.picksLockAt} is not null)`
    ),
    unique('round_locks_pool_id_round_id_key').on(table.poolId, table.roundId),
    index('round_locks_round_id_idx').on(table.roundId),
  ]
);

export const poolRoles = ['admin', 'member'] as const;

export const poolMembers = pgTable(
  'pool_members',
  {
    id: uuid().primaryKey().default(sql`uuidv7()`),
    poolId: uuid()
      .notNull()
      .references(() => pools.id, { onDelete: 'cascade' }),
    userId: uuid()
      .notNull()
      .references(() => users.id),
    role: text({ enum: poolRoles }).notNull(),
    createdAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (table) => [
    check('pool_members_role_known', sql`${table.role} in ('admin', 'member')`),
    unique('pool_members_pool_id_user_id_key').on(table.poolId, table.userId),
    index('pool_members_user_id_idx').on(table.userId),
  ]
);

export const poolRequests = pgTable(
  'pool_requests',
  {
    id: uuid().primaryKey().default(sql`uuidv7()`),
    poolId: uuid()
      .notNull()
      .references(() => pools.id, { onDelete: 'cascade' }),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (table) => [
    unique('pool_requests_pool_id_user_id_key').on(table.poolId, table.userId),
    index('pool_requests_user_id_idx').on(table.userId),
  ]
);

export const poolChangeKinds = [
  'pool_made',
  'member_joined',
  'member_let_in',
  'joining_at_once',
  'joining_after_approval',
  'link_replaced',
  'admin_passed_on',
  'admin_named',
  'admin_revoked',
  'admin_stepped_down',
  'member_left',
  'member_removed',
  'rules_changed',
  'name_changed',
  'limit_changed',
  'note_pinned',
  'note_removed',
  'lock_changed',
] as const;

export interface Change<Value> {
  readonly before: Value;
  readonly after: Value;
}

export const poolChanges = pgTable(
  'pool_changes',
  {
    id: uuid().primaryKey().default(sql`uuidv7()`),
    poolId: uuid()
      .notNull()
      .references(() => pools.id, { onDelete: 'cascade' }),
    kind: text({ enum: poolChangeKinds }).notNull(),
    actorId: uuid().references(() => users.id, { onDelete: 'set null' }),
    subjectId: uuid().references(() => users.id, { onDelete: 'set null' }),
    rules: jsonb().$type<RulesChange>(),
    name: jsonb().$type<Change<string>>(),
    memberLimit: jsonb().$type<Change<number>>(),
    picksLock: jsonb().$type<Change<PicksLock>>(),
    createdAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (table) => [
    check(
      'pool_changes_kind_known',
      sql`${table.kind} in ('pool_made', 'member_joined', 'member_let_in', 'joining_at_once', 'joining_after_approval', 'link_replaced', 'admin_passed_on', 'admin_named', 'admin_revoked', 'admin_stepped_down', 'member_left', 'member_removed', 'rules_changed', 'name_changed', 'limit_changed', 'note_pinned', 'note_removed', 'lock_changed')`
    ),
    check(
      'pool_changes_rules_kept',
      sql`(${table.kind} = 'rules_changed') = (${table.rules} is not null)`
    ),
    check(
      'pool_changes_name_kept',
      sql`(${table.kind} = 'name_changed') = (${table.name} is not null)`
    ),
    check(
      'pool_changes_member_limit_kept',
      sql`(${table.kind} = 'limit_changed') = (${table.memberLimit} is not null)`
    ),
    check(
      'pool_changes_picks_lock_kept',
      sql`(${table.kind} = 'lock_changed') = (${table.picksLock} is not null)`
    ),
    index('pool_changes_pool_id_created_at_idx').on(table.poolId, table.createdAt, table.id),
    index('pool_changes_actor_id_idx').on(table.actorId),
    index('pool_changes_subject_id_idx').on(table.subjectId),
  ]
);

export const scorePicks = pgTable(
  'score_picks',
  {
    id: uuid().primaryKey().default(sql`uuidv7()`),
    memberId: uuid()
      .notNull()
      .references(() => poolMembers.id, { onDelete: 'cascade' }),
    matchId: uuid()
      .notNull()
      .references(() => matches.id, { onDelete: 'cascade' }),
    homeGoals: smallint().notNull(),
    awayGoals: smallint().notNull(),
    createdAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (table) => [
    check('score_picks_goals_counted', sql`least(${table.homeGoals}, ${table.awayGoals}) >= 0`),
    unique('score_picks_member_id_match_id_key').on(table.memberId, table.matchId),
    index('score_picks_match_id_idx').on(table.matchId),
  ]
);

export const groupPicks = pgTable(
  'group_picks',
  {
    id: uuid().primaryKey().default(sql`uuidv7()`),
    memberId: uuid()
      .notNull()
      .references(() => poolMembers.id, { onDelete: 'cascade' }),
    groupId: uuid()
      .notNull()
      .references(() => groups.id, { onDelete: 'cascade' }),
    teamIds: uuid().array().$type<(string | null)[]>().notNull(),
    wildCard: boolean().notNull(),
    createdAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (table) => [
    unique('group_picks_member_id_group_id_key').on(table.memberId, table.groupId),
    index('group_picks_group_id_idx').on(table.groupId),
  ]
);

export const winnerPicks = pgTable(
  'winner_picks',
  {
    id: uuid().primaryKey().default(sql`uuidv7()`),
    memberId: uuid()
      .notNull()
      .references(() => poolMembers.id, { onDelete: 'cascade' }),
    matchId: uuid()
      .notNull()
      .references(() => matches.id, { onDelete: 'cascade' }),
    teamId: uuid()
      .notNull()
      .references(() => teams.id, { onDelete: 'cascade' }),
    createdAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (table) => [
    unique('winner_picks_member_id_match_id_key').on(table.memberId, table.matchId),
    index('winner_picks_match_id_idx').on(table.matchId),
    index('winner_picks_team_id_idx').on(table.teamId),
  ]
);

export const matchScoreRules = ['exact_score', 'goal_difference', 'outcome'] as const;
export const bracketRules = ['exact_match', 'right_round', 'champion', 'third_place'] as const;
export const ledgerRules = [...matchScoreRules, ...bracketRules] as const;

export const ledgerLines = pgTable(
  'ledger_lines',
  {
    id: uuid().primaryKey().default(sql`uuidv7()`),
    memberId: uuid()
      .notNull()
      .references(() => poolMembers.id, { onDelete: 'cascade' }),
    matchId: uuid()
      .notNull()
      .references(() => matches.id, { onDelete: 'cascade' }),
    teamId: uuid().references(() => teams.id, { onDelete: 'cascade' }),
    rule: text({ enum: ledgerRules }).notNull(),
    points: smallint().notNull(),
    createdAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (table) => [
    check(
      'ledger_lines_rule_known',
      sql`${table.rule} in ('exact_score', 'goal_difference', 'outcome', 'exact_match', 'right_round', 'champion', 'third_place')`
    ),
    check(
      'ledger_lines_team_kept',
      sql`(${table.rule} in ('exact_match', 'right_round', 'champion', 'third_place')) = (${table.teamId} is not null)`
    ),
    check('ledger_lines_points_given', sql`${table.points} <> 0`),
    unique('ledger_lines_member_id_match_id_rule_team_id_key')
      .on(table.memberId, table.matchId, table.rule, table.teamId)
      .nullsNotDistinct(),
    index('ledger_lines_match_id_idx').on(table.matchId),
    index('ledger_lines_team_id_idx').on(table.teamId),
  ]
);

export const emailLanguages = ['en', 'es'] as const;

export const emailSettings = pgTable(
  'email_settings',
  {
    id: uuid().primaryKey().default(sql`uuidv7()`),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    language: text({ enum: emailLanguages }).notNull(),
    createdAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (table) => [
    check('email_settings_language_known', sql`${table.language} in ('en', 'es')`),
    unique('email_settings_user_id_key').on(table.userId),
  ]
);

export * from '@zigordev/auth/drizzle';
export { eventsOutbox, handledEvents } from '@zigordev/events';
