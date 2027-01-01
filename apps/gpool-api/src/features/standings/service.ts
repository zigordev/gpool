import type { Database } from '@zigordev/events';
import { asOfOneMoment } from '../../db/reading.ts';
import { rulesOf } from '../rules/repository.ts';
import { movedSince, ranked, type Tally } from './ranking.ts';
import { standingsRepository, type TallyRow } from './repository.ts';
import type { Standing, Standings } from './schemas.ts';

type Part = 'overall' | 'round' | 'before';

function tallyOf(row: TallyRow, part: Part, playsBracket: boolean): Tally {
  const { matchScores, bracket, ...lines } = row[part];
  return {
    id: row.id,
    name: row.name,
    you: row.you,
    points: matchScores + (playsBracket ? bracket : 0),
    matchScores: { points: matchScores, ...lines },
    bracket: playsBracket ? { points: bracket } : null,
  };
}

async function readStandings(db: Database, poolId: string, userId: string): Promise<Standings> {
  const { bracket } = await rulesOf(db, poolId);
  const repository = standingsRepository(db);
  const latest = await repository.latestRound(poolId);
  const rows = await repository.tallies(poolId, userId, latest);
  const standingsBy = (part: Part): Standing[] =>
    ranked(rows.map((row) => tallyOf(row, part, bracket !== undefined)));
  const members = standingsBy('overall');
  if (latest === undefined) {
    return {
      members: members.map((standing) => ({ ...standing, movement: null })),
      latestRound: null,
    };
  }
  const { id, kind, position } = latest;
  return {
    members: movedSince(standingsBy('before'), members),
    latestRound: { id, kind, position, members: standingsBy('round') },
  };
}

export function standingsService(db: Database) {
  return {
    ofPool(poolId: string, userId: string): Promise<Standings> {
      return db.transaction((tx) => readStandings(tx, poolId, userId), asOfOneMoment);
    },
  };
}
