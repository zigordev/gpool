import * as z from 'zod';
import { playerPositions } from '../../db/schema.ts';

export const longestPlayerName = 60;

const playerName = z.string().trim().min(1).max(longestPlayerName);
const position = z.enum(playerPositions);
const shirtNumber = z.int().min(1).max(99).nullable();

export const playerSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  position,
  shirtNumber: z.int().nullable().describe('The number on the shirt, or null while it is unknown'),
});

export type Player = z.output<typeof playerSchema>;

export const playerParams = z.strictObject({ playerId: z.uuid() });

export const readPlayersBody = z.strictObject({
  text: z.string().min(1).max(10_000).describe('The list as someone typed or pasted it'),
});

export const playerLineProblems = [
  'position_unknown',
  'position_missing',
  'player_twice',
  'number_twice',
  'name_missing',
  'name_too_long',
] as const;

export type PlayerLineProblem = (typeof playerLineProblems)[number];

export const playersReadingSchema = z.object({
  players: z.array(playerSchema.omit({ id: true })),
  problems: z.array(
    z.object({
      line: z.int().positive(),
      text: z.string(),
      code: z.enum(playerLineProblems),
    })
  ),
});

export type PlayersReading = z.output<typeof playersReadingSchema>;

export const addPlayersBody = z.strictObject({
  players: z
    .array(z.strictObject({ name: playerName, position, shirtNumber }))
    .min(1)
    .max(100),
});

export type NewPlayer = z.output<typeof addPlayersBody>['players'][number];

export const addedPlayers = z.object({ items: z.array(playerSchema) });

export const updatePlayerBody = z
  .strictObject({
    name: playerName.optional(),
    position: position.optional(),
    shirtNumber: shirtNumber.optional(),
  })
  .refine((change) => Object.keys(change).length > 0, {
    message: 'names no field to change',
  });

export type PlayerChange = z.output<typeof updatePlayerBody>;
