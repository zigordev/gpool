import type { Database } from '@zigordev/events';
import { movedBy, ranked } from './ranking.ts';
import { type StandingsRepository, standingsRepository, type TallyRow } from './repository.ts';
import type { Standing, Standings } from './schemas.ts';

const asOfOneMoment = { isolationLevel: 'repeatable read', accessMode: 'read only' } as const;

function standingsOf(rows: readonly TallyRow[]): Standing[] {
  return ranked(
    rows.map(({ exactScore, goalDifference, outcome, ...member }) => ({
      ...member,
      matchScores: { exactScore, goalDifference, outcome },
    }))
  );
}

async function readStandings(
  repository: StandingsRepository,
  poolId: string,
  userId: string
): Promise<Standings> {
  const round = await repository.latestRound(poolId);
  const members = standingsOf(await repository.tallies(poolId, userId));
  if (round === undefined) {
    return {
      members: members.map((standing) => ({ ...standing, movement: null })),
      latestRound: null,
    };
  }
  const inRound = standingsOf(await repository.tallies(poolId, userId, round.id));
  return { members: movedBy(inRound, members), latestRound: { ...round, members: inRound } };
}

export function standingsService(db: Database) {
  return {
    ofPool(poolId: string, userId: string): Promise<Standings> {
      return db.transaction(
        (tx) => readStandings(standingsRepository(tx), poolId, userId),
        asOfOneMoment
      );
    },
  };
}
