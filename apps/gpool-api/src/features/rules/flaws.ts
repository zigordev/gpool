import type { FieldError } from '@zigordev/api';
import type { RoundKind } from '../seasons/formats.ts';
import { pointsIn, reachedRounds } from './bracket.ts';
import type { BracketPoints, Rules } from './schemas.ts';

function flaw(pointer: string, code: string, detail: string): FieldError {
  return { in: 'body', pointer, code, detail };
}

function nothingGiven(pointer: string): FieldError {
  return flaw(pointer, 'nothing_given', 'gives no points at all');
}

function beaten(pointer: string, points: number, easier: number): FieldError[] {
  return points > 0 && points < easier
    ? [flaw(pointer, 'less_than_easier', 'gives less than a line that is easier to reach')]
    : [];
}

function flawsInScores({ exactScore, goalDifference, outcome }: Rules['matchScores']) {
  return exactScore + goalDifference + outcome === 0
    ? [nothingGiven('/matchScores')]
    : [
        ...beaten('/matchScores/exactScore', exactScore, Math.max(goalDifference, outcome)),
        ...beaten('/matchScores/goalDifference', goalDifference, outcome),
      ];
}

function flawsInBracket(points: BracketPoints, knockout: readonly RoundKind[]): FieldError[] {
  if (knockout.length === 0) {
    return [flaw('/bracket', 'not_in_season', 'needs a knockout, and this season has none')];
  }
  const given = knockout.flatMap((kind) => Object.values(pointsIn(kind, points)));
  return Math.max(...given) === 0
    ? [nothingGiven('/bracket')]
    : reachedRounds.flatMap((round) => {
        const { exactMatch, rightRound } = points[round];
        return beaten(`/bracket/${round}/exactMatch`, exactMatch, rightRound);
      });
}

export function flawsOf(
  { matchScores, bracket }: Rules,
  knockout: readonly RoundKind[]
): FieldError[] {
  return [
    ...flawsInScores(matchScores),
    ...(bracket === undefined ? [] : flawsInBracket(bracket, knockout)),
  ];
}
