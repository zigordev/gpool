import * as z from 'zod';
import { bracketRules, roundKinds } from '../../db/schema.ts';
import { matchParams, matchSchema } from '../matches/schemas.ts';
import { poolParams } from '../pools/schemas.ts';
import { teamSchema } from '../teams/schemas.ts';

const updatedAt = z.iso.datetime();

const groupPick = z.strictObject({
  teamIds: z
    .array(z.uuid().nullable())
    .min(1)
    .max(100)
    .describe(
      'The teams of the group in the order that the person expects, with one place for each of them. Null where a place is still open'
    ),
  wildCard: z
    .boolean()
    .describe(
      'Whether the group is one of those that send one more team on, such as the best thirds'
    ),
});

export const groupPickSchema = z.object({ ...groupPick.shape, updatedAt });

export const winnerPickSchema = z.object({ teamId: z.uuid(), updatedAt });

export const savedGroupPickSchema = groupPickSchema.extend({ groupId: z.uuid() });

export type SavedGroupPick = z.output<typeof savedGroupPickSchema>;

export const savedWinnerPickSchema = winnerPickSchema.extend({ matchId: z.uuid() });

export type SavedWinnerPick = z.output<typeof savedWinnerPickSchema>;

export const pickedTreeSchema = z.object({
  groups: z
    .array(
      z.object({
        id: z.uuid(),
        name: z.string().describe('Such as A'),
        teams: z.array(teamSchema),
        pick: groupPickSchema.nullable().describe('What the person expects of it, or null'),
      })
    )
    .describe('The groups of the season. Empty when it starts with a knockout'),
  rounds: z
    .array(
      z.object({
        id: z.uuid(),
        kind: z.enum(roundKinds),
        position: z.int().positive().describe('Its place in the stage, from 1'),
        matches: z
          .array(
            matchSchema
              .omit({ roundId: true, result: true, resultMissing: true })
              .extend({ pick: winnerPickSchema.nullable().describe('The winner, or null') })
          )
          .describe('Its matches by kick-off'),
      })
    )
    .describe('The rounds of the knockout, the first one first'),
});

export type PickedTree = z.output<typeof pickedTreeSchema>;

export const bracketPicksSchema = z.object({
  asOf: z.iso.datetime().describe('When this was read, by the clock that locks the bracket'),
  locksAt: z.iso
    .datetime()
    .nullable()
    .describe(
      'From this moment nobody changes a bracket any more: when the first match of the season locks. Null while the season has no match'
    ),
  open: z.boolean().describe('Whether it takes picks now: it has a tree, and has not locked yet'),
  tree: pickedTreeSchema
    .nullable()
    .describe(
      'Null until every team is known and the matches of the knockout follow from one another without a gap'
    ),
});

export type BracketPicks = z.output<typeof bracketPicksSchema>;

export const bracketLineSchema = z.object({
  matchId: z.uuid().describe('The match that the team really plays'),
  team: teamSchema,
  rule: z
    .enum(bracketRules)
    .describe(
      'Whether the bracket has the team in this very match or in another one of the round, or as the winner of the last match'
    ),
  points: z.int(),
});

export type BracketLine = z.output<typeof bracketLineSchema>;

export const groupPickParams = poolParams.extend({ groupId: z.uuid() });

export const saveGroupPickBody = groupPick.refine(
  ({ teamIds }) => {
    const placed = teamIds.filter((teamId) => teamId !== null);
    return new Set(placed).size === placed.length;
  },
  { path: ['teamIds'], message: 'names a team twice' }
);

export type NewGroupPick = z.output<typeof saveGroupPickBody>;

export const winnerPickParams = poolParams.extend(matchParams.shape);

export const saveWinnerPickBody = z.strictObject({
  teamId: z.uuid().describe('The team that goes on, or wins the last match'),
});

export type NewWinnerPick = z.output<typeof saveWinnerPickBody>;
