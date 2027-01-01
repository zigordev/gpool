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
  points: z.int().describe('Those of all the games together'),
  matchScores: z
    .object({
      points: z.int(),
      exactScore: count,
      goalDifference: count,
      outcome: count,
    })
    .describe(
      'What the picks of a score gave, and how many of them earned the points of each line of the rules'
    ),
  bracket: z
    .object({ points: z.int() })
    .nullable()
    .describe('What the bracket gave, or null in a pool that does not play it'),
});

export type Standing = z.output<typeof standingSchema>;

export const movedStandingSchema = standingSchema.extend({
  movement: z
    .int()
    .nullable()
    .describe(
      'How many positions they moved since the latest round began: above 0 for up, below 0 for down. Null while nobody has points from a round before it'
    ),
});

export type MovedStanding = z.output<typeof movedStandingSchema>;

export const standingsSchema = z.object({
  members: z.array(movedStandingSchema).describe('Everyone in the pool, the first position first'),
  latestRound: matchDetailSchema.shape.round
    .extend({
      members: z
        .array(standingSchema)
        .describe(
          'The same members, by what this round gave them. The bracket gives the points of a team in the round that it reached'
        ),
    })
    .nullable()
    .describe('The last round that has a result, or null before the first result'),
});

export type Standings = z.output<typeof standingsSchema>;
