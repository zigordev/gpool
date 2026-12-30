import type { Standing } from './schemas.ts';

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
