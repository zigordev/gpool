import * as z from 'zod';
import { roundKinds, stageKinds } from '../../db/schema.ts';
import { resultSchema } from '../results/schemas.ts';
import { teamSchema } from '../teams/schemas.ts';

const team = teamSchema.nullable().describe('Null while nobody knows which team it is');

export const matchSchema = z.object({
  id: z.uuid(),
  roundId: z.uuid(),
  kickOff: z.iso.datetime(),
  homeTeam: team,
  awayTeam: team,
  result: resultSchema.nullable(),
  resultMissing: z
    .boolean()
    .describe('Whether it started two hours ago or earlier and has no result yet'),
});

export type Match = z.output<typeof matchSchema>;

export const matchDetailSchema = matchSchema.extend({
  seasonId: z.uuid(),
  stage: z.enum(stageKinds),
  round: z.object({
    id: z.uuid(),
    kind: z.enum(roundKinds),
    position: z.int().positive().describe('Its place in the stage, from 1'),
  }),
  pickCount: z
    .int()
    .nonnegative()
    .describe('How many picks of its score the pools hold, whoever made them'),
});

export type MatchDetail = z.output<typeof matchDetailSchema>;

export const roundDetailSchema = matchDetailSchema.shape.round.extend({
  seasonId: z.uuid(),
  stage: z.enum(stageKinds),
  matchCount: z.int().nonnegative().describe('How many matches the round has when it is complete'),
  matches: z.array(matchSchema).describe('The matches that Gpool knows, by kick-off'),
});

export type RoundDetail = z.output<typeof roundDetailSchema>;

export const matchParams = z.strictObject({ matchId: z.uuid() });
export const roundParams = z.strictObject({ roundId: z.uuid() });

function isTimeZone(zone: string): boolean {
  try {
    Temporal.Instant.fromEpochMilliseconds(0).toZonedDateTimeISO(zone);
    return true;
  } catch {
    return false;
  }
}

export const readMatchesBody = z.strictObject({
  text: z.string().min(1).max(50_000).describe('The list as someone typed or pasted it'),
  timeZone: z
    .string()
    .max(60)
    .refine(isTimeZone, { message: 'is no time zone' })
    .describe('Such as Europe/Madrid or -03:00, for the times whose zone the list does not name'),
});

export const matchLineProblems = [
  'team_unknown',
  'date_unknown',
  'date_missing',
  'time_missing',
  'round_unknown',
  'round_full',
  'groups_differ',
  'team_busy',
  'teams_met',
] as const;

export type MatchLineProblem = (typeof matchLineProblems)[number];

const teamId = z.uuid().nullable().describe('Null while nobody knows which team it is');

export const matchesReadingSchema = z.object({
  matches: z
    .array(
      z.object({
        matchId: z
          .uuid()
          .nullable()
          .describe('The match that Gpool has and the list changes, or null for a new one'),
        roundId: z.uuid(),
        kickOff: z.iso.datetime(),
        homeTeamId: teamId,
        awayTeamId: teamId,
      })
    )
    .describe('What is new, by round and kick-off'),
  unchanged: z.int().nonnegative().describe('How many matches of the list Gpool has already'),
  timeZoneUsed: z.boolean().describe('Whether the list left the zone of any time to timeZone'),
  problems: z.array(
    z.object({
      line: z.int().positive(),
      text: z.string(),
      code: z.enum(matchLineProblems),
    })
  ),
});

export type MatchesReading = z.output<typeof matchesReadingSchema>;

const kickOff = z.iso.datetime({ offset: true });

export const saveMatchesBody = z.strictObject({
  matches: z
    .array(
      z.strictObject({
        matchId: z.uuid().nullable().describe('The match to change, or null for a new one'),
        roundId: z.uuid(),
        kickOff,
        homeTeamId: teamId,
        awayTeamId: teamId,
      })
    )
    .min(1)
    .max(500),
});

export type SaveMatches = z.output<typeof saveMatchesBody>['matches'];

export const savedMatches = z.object({ items: z.array(matchSchema) });

export const updateMatchBody = z
  .strictObject({
    kickOff: kickOff.optional(),
    homeTeamId: teamId.optional(),
    awayTeamId: teamId.optional(),
  })
  .refine((change) => Object.keys(change).length > 0, {
    message: 'names no field to change',
  });

export type MatchChange = z.output<typeof updateMatchBody>;
