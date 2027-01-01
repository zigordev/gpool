import type { RoundKind } from '../seasons/formats.ts';
import type { BracketPoints, Game, Rules } from './schemas.ts';

export interface RoundPoints {
  readonly exactMatch: number;
  readonly rightRound: number;
  readonly winner: number;
}

export const reachedRounds = ['roundOf32', 'roundOf16', 'quarterFinals', 'semiFinals'] as const;

export function pointsIn(kind: RoundKind, points: BracketPoints): RoundPoints {
  switch (kind) {
    case 'round_of_32':
      return { ...points.roundOf32, winner: 0 };
    case 'round_of_16':
      return { ...points.roundOf16, winner: 0 };
    case 'quarter_finals':
      return { ...points.quarterFinals, winner: 0 };
    case 'semi_finals':
      return { ...points.semiFinals, winner: 0 };
    case 'final':
      return { exactMatch: points.final, rightRound: points.final, winner: points.champion };
    case 'third_place':
      return { exactMatch: 0, rightRound: 0, winner: points.thirdPlace };
    case 'matchday':
      return { exactMatch: 0, rightRound: 0, winner: 0 };
  }
}

export function gamesFor(hasKnockout: boolean): Game[] {
  return hasKnockout ? ['match_scores', 'bracket'] : ['match_scores'];
}

export function gamesIn({ bracket }: Rules): Game[] {
  return gamesFor(bracket !== undefined);
}
