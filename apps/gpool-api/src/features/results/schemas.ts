import * as z from 'zod';

const goals = z.int().min(0).max(99);
export const scoreBody = z.strictObject({ home: goals, away: goals });
const whole = z.object({ home: z.int(), away: z.int() });

export const resultSchema = z.object({
  afterNinetyMinutes: whole.describe('The goals of each team when the 90 minutes were over'),
  afterExtraTime: whole
    .nullable()
    .describe('All the goals by the end of extra time, or null when none was played'),
  shootOut: whole
    .nullable()
    .describe('The kicks each team scored on penalties, or null without a shoot-out'),
  bestPlayerId: z.uuid().nullable().describe('The best player of the match, or null'),
});

export type Result = z.output<typeof resultSchema>;

export const saveResultBody = z.strictObject({
  afterNinetyMinutes: scoreBody,
  afterExtraTime: scoreBody.nullable(),
  shootOut: scoreBody.nullable(),
  bestPlayerId: z.uuid().nullable(),
});
