import * as z from 'zod';
import { matchDetailSchema } from '../matches/schemas.ts';
import { poolMemberSchema } from '../pools/schemas.ts';

const count = z.int().nonnegative();

export const standingSchema = poolMemberSchema.pick({ id: true, name: true, you: true }).extend({
  position: z
    .int()
    .positive()
    .describe(
      'From 1. Members with the same points, exact scores and picks that earned points share it'
    ),
  points: z.int(),
  matchScores: z
    .object({
      exactScore: count,
      goalDifference: count,
      outcome: count,
    })
    .describe('How many picks of a score earned the points of each line of the rules'),
});

export type Standing = z.output<typeof standingSchema>;

export const standingsSchema = z.object({
  members: z.array(standingSchema).describe('Everyone in the pool, the first position first'),
  latestRound: matchDetailSchema.shape.round
    .extend({
      members: z.array(standingSchema).describe('The same members, by what this round gave them'),
    })
    .nullable()
    .describe('The last round that has a result, or null before the first result'),
});

export type Standings = z.output<typeof standingsSchema>;
