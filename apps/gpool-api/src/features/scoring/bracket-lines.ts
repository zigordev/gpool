import type { Bracket, Tie } from 'gpool-bracket';
import type { bracketRules } from '../../db/schema.ts';
import { pointsIn, type RoundPoints } from '../rules/bracket.ts';
import type { BracketPoints } from '../rules/schemas.ts';
import type { RoundKind } from '../seasons/formats.ts';

export type BracketRule = (typeof bracketRules)[number];

export interface KnockoutMatch {
  readonly id: string;
  readonly homeOrigin: string | null;
  readonly awayOrigin: string | null;
  readonly homeTeamId: string | null;
  readonly awayTeamId: string | null;
  readonly winnerId: string | null;
}

export interface KnockoutRound {
  readonly kind: RoundKind;
  readonly matches: readonly KnockoutMatch[];
}

export interface BracketLine {
  readonly matchId: string;
  readonly teamId: string;
  readonly rule: BracketRule;
  readonly points: number;
}

function teamsSent(
  { homeOrigin, awayOrigin }: KnockoutMatch,
  { home, away }: Pick<Tie, 'home' | 'away'>
): string[] {
  return [homeOrigin && home, awayOrigin && away].filter((teamId) => teamId !== null);
}

function reachedBy(isThere: boolean, { exactMatch, rightRound }: RoundPoints) {
  return isThere && exactMatch > 0
    ? ({ rule: 'exact_match', points: exactMatch } as const)
    : ({ rule: 'right_round', points: rightRound } as const);
}

export function bracketLines(
  { ties }: Pick<Bracket, 'ties'>,
  rounds: readonly KnockoutRound[],
  points: BracketPoints
): BracketLine[] {
  return rounds.flatMap(({ kind, matches }) => {
    const worth = pointsIn(kind, points);
    const expectedIn = new Map(
      matches.flatMap((match) => {
        const tie = ties.get(match.id);
        return tie === undefined
          ? []
          : teamsSent(match, tie).map((teamId) => [teamId, match.id] as const);
      })
    );
    return matches
      .flatMap((match): BracketLine[] => {
        const { id: matchId, homeTeamId, awayTeamId, winnerId } = match;
        const reached = teamsSent(match, { home: homeTeamId, away: awayTeamId })
          .filter((teamId) => expectedIn.has(teamId))
          .map((teamId) => ({
            matchId,
            teamId,
            ...reachedBy(expectedIn.get(teamId) === matchId, worth),
          }));
        return winnerId !== null && ties.get(matchId)?.winner === winnerId
          ? [
              ...reached,
              {
                matchId,
                teamId: winnerId,
                rule: kind === 'final' ? 'champion' : 'third_place',
                points: worth.winner,
              },
            ]
          : reached;
      })
      .filter((line) => line.points > 0);
  });
}
