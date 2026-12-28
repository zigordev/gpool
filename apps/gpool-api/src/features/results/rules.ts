import type { FieldError } from '@zigordev/api';
import type { StageKind } from '../seasons/formats.ts';
import type { Result } from './schemas.ts';

type Score = Result['afterNinetyMinutes'];

function isDraw({ home, away }: Score): boolean {
  return home === away;
}

function flaw(field: 'afterExtraTime' | 'shootOut', code: string, detail: string): FieldError {
  return { in: 'body', pointer: `/${field}`, code, detail };
}

export function flawsOf(result: Omit<Result, 'bestPlayerId'>, stage: StageKind): FieldError[] {
  const { afterNinetyMinutes, afterExtraTime, shootOut } = result;
  const flaws: FieldError[] = [];
  if (stage === 'table') {
    const detail = 'is only for a match that needs a winner';
    return [
      ...(afterExtraTime === null ? [] : [flaw('afterExtraTime', 'not_played', detail)]),
      ...(shootOut === null ? [] : [flaw('shootOut', 'not_played', detail)]),
    ];
  }
  if (afterExtraTime !== null && !isDraw(afterNinetyMinutes)) {
    flaws.push(flaw('afterExtraTime', 'no_draw', 'follows only a draw after 90 minutes'));
  } else if (
    afterExtraTime !== null &&
    (afterExtraTime.home < afterNinetyMinutes.home || afterExtraTime.away < afterNinetyMinutes.away)
  ) {
    flaws.push(flaw('afterExtraTime', 'fewer_goals', 'has fewer goals than after 90 minutes'));
  }
  const isOpen = isDraw(afterExtraTime ?? afterNinetyMinutes);
  if (shootOut === null && isOpen) {
    flaws.push(flaw('shootOut', 'winner_missing', 'is needed, because this match has a winner'));
  } else if (shootOut !== null && !isOpen) {
    flaws.push(flaw('shootOut', 'no_draw', 'follows only a draw'));
  } else if (shootOut !== null && isDraw(shootOut)) {
    flaws.push(flaw('shootOut', 'winner_missing', 'needs a winner'));
  }
  return flaws;
}
