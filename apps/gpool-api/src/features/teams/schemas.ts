import * as z from 'zod';
import { playerSchema } from '../players/schemas.ts';

export const namesSchema = z.object({ en: z.string(), es: z.string() });

export type Names = z.output<typeof namesSchema>;

export const longestTeamName = 60;

const teamName = z.string().trim().min(1).max(longestTeamName);

export const teamNames = z.strictObject({ en: teamName, es: teamName });

export const teamSchema = z.object({
  id: z.uuid(),
  groupId: z.uuid().nullable().describe('The group the team plays in, if it plays in one'),
  names: namesSchema,
});

export type Team = z.output<typeof teamSchema>;

export const listedTeamSchema = teamSchema.extend({
  playerCount: z.int().nonnegative().describe('How many players its squad holds so far'),
});

export type ListedTeam = z.output<typeof listedTeamSchema>;

export const teamDetailSchema = teamSchema.extend({
  seasonId: z.uuid(),
  players: z.array(playerSchema).describe('Its squad, by shirt number'),
});

export type TeamDetail = z.output<typeof teamDetailSchema>;

export const teamParams = z.strictObject({ teamId: z.uuid() });

export const readTeamsBody = z.strictObject({
  text: z.string().min(1).max(10_000).describe('The list as someone typed or pasted it'),
});

export const teamLineProblems = [
  'group_unknown',
  'group_missing',
  'group_full',
  'team_twice',
  'name_too_long',
] as const;

export type TeamLineProblem = (typeof teamLineProblems)[number];

export const teamsReadingSchema = z.object({
  teams: z.array(
    z.object({
      groupId: z.uuid().nullable(),
      names: namesSchema,
      country: z.boolean().describe('Whether the name is a country that Gpool knows'),
    })
  ),
  problems: z.array(
    z.object({
      line: z.int().positive(),
      text: z.string(),
      code: z.enum(teamLineProblems),
    })
  ),
});

export type TeamsReading = z.output<typeof teamsReadingSchema>;

export const addTeamsBody = z.strictObject({
  teams: z
    .array(z.strictObject({ groupId: z.uuid().nullable(), names: teamNames }))
    .min(1)
    .max(100),
});

export type NewTeam = z.output<typeof addTeamsBody>['teams'][number];

export const addedTeams = z.object({ items: z.array(teamSchema) });

export const updateTeamBody = z
  .strictObject({ groupId: z.uuid().nullable().optional(), names: teamNames.optional() })
  .refine((change) => Object.keys(change).length > 0, {
    message: 'names no field to change',
  });

export type TeamChange = z.output<typeof updateTeamBody>;
