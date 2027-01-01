import { pageSchema } from '@zigordev/api';
import * as z from 'zod';

const points = z.int().min(0).max(99);

const matchScores = {
  exactScore: points.describe('For the exact score'),
  goalDifference: points.describe('For the right goal difference in a match that a team won'),
  outcome: points.describe('For the right winner, or for a draw'),
};

const reached = {
  exactMatch: points.describe(
    'For each team that plays in the very match where the bracket has it'
  ),
  rightRound: points.describe('For each team that plays in another match of that round'),
};

function bracketWith(round: z.ZodObject<typeof reached>) {
  return {
    roundOf32: round,
    roundOf16: round,
    quarterFinals: round,
    semiFinals: round,
    final: points.describe('For each team that reaches the final'),
    champion: points.describe('For the team that wins it, on top of the points for the final'),
    thirdPlace: points.describe('For the team that wins the match for third place'),
  };
}

export const rulesSchema = z.object({
  matchScores: z
    .object(matchScores)
    .describe(
      'What the pick of a score earns: only the best of these that it reaches. 0 stands where the pool gives nothing'
    ),
  bracket: z
    .object(bracketWith(z.object(reached)))
    .optional()
    .describe(
      'What a bracket earns, round by round. It names every round, also those that the season does not have. Left out in a pool that does not play the bracket'
    ),
});

export type Rules = z.output<typeof rulesSchema>;
export type BracketPoints = NonNullable<Rules['bracket']>;

export const saveRulesBody = z.strictObject({
  matchScores: z.strictObject(matchScores),
  bracket: z.strictObject(bracketWith(z.strictObject(reached))).optional(),
});

export const rulesChangeSchema = z.object({ before: rulesSchema, after: rulesSchema });

export type RulesChange = z.output<typeof rulesChangeSchema>;

export const ruleSetIds = ['classic', 'simple', 'four_three_two'] as const;

export type RuleSetId = (typeof ruleSetIds)[number];

export const ruleSetSchema = z.object({
  id: z.enum(ruleSetIds).describe('Names the set when a pool is made from it'),
  rules: rulesSchema,
});

export type RuleSet = z.output<typeof ruleSetSchema>;

export const listRuleSetsQuery = z.strictObject({});

export const ruleSetsPage = pageSchema(ruleSetSchema);

export const games = ['match_scores', 'bracket'] as const;

export type Game = (typeof games)[number];
