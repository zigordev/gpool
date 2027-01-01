import type { MovedStanding, Standing } from './schemas.ts';

export type Tally = Omit<Standing, 'position'>;

function picksWithPoints({ matchScores }: Tally): number {
  return matchScores.exactScore + matchScores.goalDifference + matchScores.outcome;
}

function compare(one: Tally, other: Tally): number {
  return (
    other.points - one.points ||
    other.matchScores.exactScore - one.matchScores.exactScore ||
    picksWithPoints(other) - picksWithPoints(one)
  );
}

export function ranked(tallies: readonly Tally[]): Standing[] {
  const ordered = tallies.toSorted(compare);
  return ordered.map((tally) => ({
    ...tally,
    position: ordered.findIndex((other) => compare(tally, other) === 0) + 1,
  }));
}

export function movedSince(
  before: readonly Standing[],
  members: readonly Standing[]
): MovedStanding[] {
  const hadPoints = before.some(({ points }) => points !== 0);
  const positions = new Map(before.map(({ id, position }) => [id, position]));
  return members.map((standing) => ({
    ...standing,
    movement: hadPoints ? (positions.get(standing.id) as number) - standing.position : null,
  }));
}
