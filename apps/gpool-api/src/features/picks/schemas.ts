import { pageSchema } from '@zigordev/api';
import * as z from 'zod';
import { stageKinds } from '../../db/schema.ts';
import { matchDetailSchema, matchParams, matchSchema, roundParams } from '../matches/schemas.ts';
import { poolParams } from '../pools/schemas.ts';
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

export const poolRoundSchema = matchDetailSchema.shape.round.extend({
  stage: z.enum(stageKinds),
  current: z.boolean().describe('Whether it holds the match that locks next'),
  openMatches: z.int().nonnegative().describe('How many of its matches take a pick now'),
  missingPicks: z
    .int()
    .nonnegative()
    .describe('How many of those the person who asks has not picked yet'),
});

export type PoolRound = z.output<typeof poolRoundSchema>;

export const pickedMatchSchema = matchSchema
  .pick({ id: true, kickOff: true, homeTeam: true, awayTeam: true })
  .extend({
    locksAt: z.iso.datetime().describe('From this moment it takes no pick any more'),
    open: z
      .boolean()
      .describe('Whether it takes a pick now: both teams are known, and it has not locked yet'),
    pick: pickSchema.nullable().describe('What the person who asks picked, or null'),
  });

export type PickedMatch = z.output<typeof pickedMatchSchema>;

export const poolRoundDetailSchema = poolRoundSchema.extend({
  asOf: z.iso.datetime().describe('When this was read, by the clock that locks the matches'),
  matches: z.array(pickedMatchSchema).describe('The matches that Gpool knows, by kick-off'),
});

export type PoolRoundDetail = z.output<typeof poolRoundDetailSchema>;

export const listPoolRoundsQuery = z.strictObject({});

export const poolRoundsPage = pageSchema(poolRoundSchema);

export const poolRoundParams = poolParams.extend(roundParams.shape);

export const scorePickParams = poolParams.extend(matchParams.shape);

export const saveScorePickBody = scoreBody.extend({
  homeTeamId: z.uuid().describe('The home team that the pick is for'),
  awayTeamId: z.uuid().describe('The away team that the pick is for'),
});

export type NewPick = z.output<typeof saveScorePickBody>;
