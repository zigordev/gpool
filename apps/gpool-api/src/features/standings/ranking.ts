import type { MovedStanding, Standing } from './schemas.ts';

export type Tally = Omit<Standing, 'position'>;
type Earned = Pick<Tally, 'points' | 'matchScores'>;

const nothing: Earned = {
  points: 0,
  matchScores: { exactScore: 0, goalDifference: 0, outcome: 0 },
};

function picksWithPoints({ matchScores }: Earned): number {
  return matchScores.exactScore + matchScores.goalDifference + matchScores.outcome;
}

function compare(one: Earned, other: Earned): number {
  return (
    other.points - one.points ||
    other.matchScores.exactScore - one.matchScores.exactScore ||
    picksWithPoints(other) - picksWithPoints(one)
  );
}

function positionIn(ordered: readonly Earned[], earned: Earned): number {
  return ordered.findIndex((other) => compare(earned, other) === 0) + 1;
}

export function ranked(tallies: readonly Tally[]): Standing[] {
  const ordered = tallies.toSorted(compare);
  return ordered.map((tally) => ({ ...tally, position: positionIn(ordered, tally) }));
}

function less(all: Earned, part: Earned): Earned {
  return {
    points: all.points - part.points,
    matchScores: {
      exactScore: all.matchScores.exactScore - part.matchScores.exactScore,
      goalDifference: all.matchScores.goalDifference - part.matchScores.goalDifference,
      outcome: all.matchScores.outcome - part.matchScores.outcome,
    },
  };
}

export function movedBy(round: readonly Standing[], members: readonly Standing[]): MovedStanding[] {
  const inRound = new Map<string, Earned>(round.map((standing) => [standing.id, standing]));
  const moves = members.map((standing) => ({
    standing,
    before: less(standing, inRound.get(standing.id) ?? nothing),
  }));
  const ordered = moves.map(({ before }) => before).toSorted(compare);
  const hadPoints = ordered.some((before) => compare(before, nothing) !== 0);
  return moves.map(({ standing, before }) => ({
    ...standing,
    movement: hadPoints ? positionIn(ordered, before) - standing.position : null,
  }));
}
