import { pageSchema } from '@zigordev/api';
import * as z from 'zod';

const points = z.int().min(0).max(99);

const matchScores = {
  exactScore: points.describe('For the exact score'),
  goalDifference: points.describe('For the right goal difference in a match that a team won'),
  outcome: points.describe('For the right winner, or for a draw'),
};

export const rulesSchema = z.object({
  matchScores: z
    .object(matchScores)
    .describe(
      'What the pick of a score earns: only the best of these that it reaches. 0 stands where the pool gives nothing'
    ),
});

export type Rules = z.output<typeof rulesSchema>;

export const saveRulesBody = z.strictObject({ matchScores: z.strictObject(matchScores) });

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
