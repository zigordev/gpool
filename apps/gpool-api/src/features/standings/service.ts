import { ranked } from './ranking.ts';
import type { StandingsRepository, TallyRow } from './repository.ts';
import type { Standing, Standings } from './schemas.ts';

function standingsOf(rows: readonly TallyRow[]): Standing[] {
  return ranked(
    rows.map(({ exactScore, goalDifference, outcome, ...member }) => ({
      ...member,
      matchScores: { exactScore, goalDifference, outcome },
    }))
  );
}

export function standingsService(repository: StandingsRepository) {
  return {
    async ofPool(poolId: string, userId: string): Promise<Standings> {
      const round = await repository.latestRound(poolId);
      return {
        members: standingsOf(await repository.tallies(poolId, userId)),
        latestRound:
          round === undefined
            ? null
            : {
                ...round,
                members: standingsOf(await repository.tallies(poolId, userId, round.id)),
              },
      };
    },
  };
}
