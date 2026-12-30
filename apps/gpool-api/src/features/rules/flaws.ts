import type { FieldError } from '@zigordev/api';
import type { Rules } from './schemas.ts';

function flaw(pointer: string, code: string, detail: string): FieldError {
  return { in: 'body', pointer, code, detail };
}

export function flawsOf({ matchScores }: Rules): FieldError[] {
  const { exactScore, goalDifference, outcome } = matchScores;
  if (exactScore + goalDifference + outcome === 0) {
    return [flaw('/matchScores', 'nothing_given', 'gives no points at all')];
  }
  const isBeaten = (points: number, easier: number) => points > 0 && points < easier;
  const detail = 'gives less than a line that is easier to reach';
  return [
    ...(isBeaten(exactScore, Math.max(goalDifference, outcome))
      ? [flaw('/matchScores/exactScore', 'less_than_easier', detail)]
      : []),
    ...(isBeaten(goalDifference, outcome)
      ? [flaw('/matchScores/goalDifference', 'less_than_easier', detail)]
      : []),
  ];
}
