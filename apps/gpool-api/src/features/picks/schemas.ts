import { pageSchema } from '@zigordev/api';
import * as z from 'zod';
import { matchScoreRules, stageKinds } from '../../db/schema.ts';
import { bracketLineSchema } from '../bracket/schemas.ts';
import { matchDetailSchema, matchParams, matchSchema, roundParams } from '../matches/schemas.ts';
import { poolMemberSchema, poolParams } from '../pools/schemas.ts';
import { scoreBody } from '../results/schemas.ts';

const goals = z.int().nonnegative();

export const pickSchema = z.object({
  home: goals,
  away: goals,
  updatedAt: z.iso.datetime(),
});

export type Pick = z.output<typeof pickSchema>;

export const savedPickSchema = pickSchema.extend({ matchId: z.uuid() });

export type SavedPick = z.output<typeof savedPickSchema>;

const roundSchema = matchDetailSchema.shape.round.extend({ stage: z.enum(stageKinds) });

export const poolRoundSchema = roundSchema.extend({
  current: z
    .boolean()
    .describe('Whether it holds the match that locks next, the first one when several do'),
  due: z
    .boolean()
    .describe(
      'Whether it is time for its picks: it holds a match that locks next, or it takes picks in a pool that locks on one date'
    ),
  nearest: z
    .boolean()
    .describe('Whether it holds the match whose kick-off is closest to now, before or after'),
  knownMatches: z.int().nonnegative().describe('How many of its matches Gpool knows'),
  openMatches: z.int().nonnegative().describe('How many of its matches take a pick now'),
  missingPicks: z
    .int()
    .nonnegative()
    .describe('How many of those the person who asks has not picked yet'),
});

export type PoolRound = z.output<typeof poolRoundSchema>;

const earnedSchema = z
  .object({ rule: z.enum(matchScoreRules), points: z.int() })
  .nullable()
  .describe(
    'The line of the rules that the pick reached, with its points. Null when it earned none, and until the result is counted'
  );

export type Earned = z.output<typeof earnedSchema>;

export const pickedMatchSchema = matchSchema.omit({ roundId: true, resultMissing: true }).extend({
  locksAt: z.iso
    .datetime()
    .describe(
      'From this moment it takes no pick any more: its kick-off, or earlier when the pool says so'
    ),
  open: z
    .boolean()
    .describe('Whether it takes a pick now: both teams are known, and it has not locked yet'),
  pick: pickSchema.nullable().describe('What the person who asks picked, or null'),
  earned: earnedSchema,
});

export type PickedMatch = z.output<typeof pickedMatchSchema>;

const asOf = z.iso.datetime().describe('When this was read, by the clock that locks the matches');

const matchOfRoundSchema = pickedMatchSchema.extend({
  pick: pickSchema
    .extend({
      updatedAt: pickSchema.shape.updatedAt
        .nullable()
        .describe('When it was saved. Null for the pick of somebody else'),
    })
    .nullable()
    .describe(
      'What that person picked. Null without a pick, and for somebody else until the match has locked'
    ),
});

export type MatchOfRound = z.output<typeof matchOfRoundSchema>;

export const poolRoundDetailSchema = poolRoundSchema.extend({
  asOf,
  matches: z.array(matchOfRoundSchema).describe('The matches that Gpool knows, by kick-off'),
  bracket: z
    .array(bracketLineSchema)
    .describe(
      'What the bracket of that person earned with the teams that reached this round. Empty without any'
    ),
});

export type PoolRoundDetail = z.output<typeof poolRoundDetailSchema>;

export const memberPickSchema = poolMemberSchema.pick({ id: true, name: true, you: true }).extend({
  pick: pickSchema.pick({ home: true, away: true }).nullable().describe('Null without a pick'),
  earned: earnedSchema,
});

export type MemberPick = z.output<typeof memberPickSchema>;

export const poolMatchSchema = pickedMatchSchema.extend({
  asOf,
  round: roundSchema,
  picks: z
    .array(memberPickSchema)
    .nullable()
    .describe(
      'What everyone in the pool picked, the most points first. Null until the match has locked, for an admin too'
    ),
});

export type PoolMatch = z.output<typeof poolMatchSchema>;

export const listPoolRoundsQuery = z.strictObject({});

export const poolRoundsPage = pageSchema(poolRoundSchema);

export const poolRoundParams = poolParams.extend(roundParams.shape);

export const getPoolRoundQuery = z.strictObject({
  memberId: z
    .uuid()
    .optional()
    .describe('Whose picks and points to show. Without it, those of the person who asks'),
});

export const poolMatchParams = poolParams.extend(matchParams.shape);

export const saveScorePickBody = scoreBody.extend({
  homeTeamId: z.uuid().describe('The home team that the pick is for'),
  awayTeamId: z.uuid().describe('The away team that the pick is for'),
});

export type NewPick = z.output<typeof saveScorePickBody>;
