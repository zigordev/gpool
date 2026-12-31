import { listQuery, pageSchema } from '@zigordev/api';
import * as z from 'zod';
import { roundKinds, stageKinds } from '../../db/schema.ts';
import { matchSchema } from '../matches/schemas.ts';
import { listedTeamSchema, namesSchema } from '../teams/schemas.ts';
import { tournamentSizes } from './formats.ts';
import { treeFlaws } from './tree.ts';

const count = z.int().nonnegative();
const missingResults = count.describe(
  'How many matches started two hours ago or earlier and have no result yet'
);

export const seasonSchema = z.object({
  id: z.uuid(),
  name: z.string().describe('Such as 2028, or 2028-29'),
  competition: z.object({ id: z.uuid(), names: namesSchema }),
  teamCount: count.describe('How many teams take part'),
  knownTeams: count.describe('How many of them have a name so far'),
  matchCount: count.describe('How many matches all its rounds hold'),
  missingResults,
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export type Season = z.output<typeof seasonSchema>;

export const stageSchema = z.object({
  id: z.uuid(),
  kind: z
    .enum(stageKinds)
    .describe('A table, where teams play for points in their group, or a knockout'),
  groups: z.array(
    z.object({
      id: z.uuid(),
      name: z.string().nullable().describe('Such as A, or null for the one table of a league'),
      teamCount: count,
    })
  ),
  rounds: z.array(
    z.object({
      id: z.uuid(),
      kind: z.enum(roundKinds),
      position: z.int().positive().describe('Its place in the stage, from 1'),
      matchCount: count.describe('How many matches it has when it is complete'),
      knownMatches: count.describe('How many of them Gpool knows so far'),
      missingResults,
    })
  ),
});

export type Stage = z.output<typeof stageSchema>;

export const bracketSchema = z.object({
  flaws: z
    .array(
      z.object({
        code: z
          .enum(treeFlaws)
          .describe(
            'A round lacks matches, a match lacks its number or shares it, a side lacks its origin, names one that is not there or shares it, or a place goes to no match'
          ),
        roundId: z.uuid(),
        match: matchSchema.nullable().describe('Null when no single match is meant'),
        origin: z.string().nullable().describe('The origin that is meant, such as W37, or null'),
      })
    )
    .describe('What is missing or wrong, by round. Empty once the matches make one whole tree'),
});

export type Bracket = z.output<typeof bracketSchema>;

export const seasonDetailSchema = seasonSchema.extend({
  stages: z.array(stageSchema),
  teams: z.array(listedTeamSchema),
  matchesWithoutResult: z
    .array(matchSchema)
    .describe('The matches that wait for their result, the first one played first'),
  bracket: bracketSchema
    .nullable()
    .describe('How its knockout matches follow from one another. Null without a knockout stage'),
});

export type SeasonDetail = z.output<typeof seasonDetailSchema>;

export const seasonParams = z.strictObject({ seasonId: z.uuid() });

export const listSeasonsQuery = listQuery({
  filters: {},
  sort: ['createdAt'],
  defaultSort: '-createdAt',
});

export type ListSeasons = z.output<typeof listSeasonsQuery>;

export const seasonsPage = pageSchema(seasonSchema);

const competitionName = z.string().trim().min(1).max(80);
const competitionNames = z.strictObject({ en: competitionName, es: competitionName });
const seasonName = z.string().trim().min(1).max(20);

export const createSeasonBody = z
  .strictObject({
    competitionId: z.uuid().optional().describe('A competition that Gpool holds already'),
    competitionNames: competitionNames.optional().describe('The names of a new competition'),
    name: seasonName,
    format: z.strictObject({
      teams: z.literal(tournamentSizes).describe('How many teams, in groups of four'),
      thirdPlace: z.boolean().describe('Whether the losers of the semi-finals play a match'),
    }),
  })
  .refine(
    (season) => (season.competitionId === undefined) !== (season.competitionNames === undefined),
    { path: ['competitionId'], message: 'or competitionNames is needed, and never both' }
  );

export type CreateSeason = z.output<typeof createSeasonBody>;

export const updateSeasonBody = z
  .strictObject({
    competitionNames: competitionNames
      .optional()
      .describe('They change for every season of the competition'),
    name: seasonName.optional(),
  })
  .refine((change) => Object.keys(change).length > 0, {
    message: 'names no field to change',
  });

export type SeasonChange = z.output<typeof updateSeasonBody>;
