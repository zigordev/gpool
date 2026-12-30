import { expect } from 'vitest';
import type { App } from '../src/app.ts';
import { poolMembers, results, scorePicks } from '../src/db/schema.ts';
import type { Match } from '../src/features/matches/schemas.ts';
import type { Pool } from '../src/features/pools/schemas.ts';
import type { Score } from '../src/features/scoring/match-scores.ts';
import { idOf } from './pools.ts';
import type { Call } from './signed-in.ts';

export interface Ending {
  readonly extraTime?: string;
  readonly shootOut?: string;
}

export function scoreOf(text: string): Score {
  const [home = 0, away = 0] = text.split('-').map(Number);
  return { home, away };
}

export async function putInPool(
  { db }: Pick<App, 'db'>,
  person: Call,
  { id }: Pool
): Promise<string> {
  const [member] = await db
    .insert(poolMembers)
    .values({ poolId: id, userId: await idOf(person), role: 'member' })
    .returning({ id: poolMembers.id });
  return member?.id as string;
}

export async function pickScore(
  { db }: Pick<App, 'db'>,
  memberId: string,
  matchId: string,
  text: string
): Promise<void> {
  const { home, away } = scoreOf(text);
  await db.insert(scorePicks).values({ memberId, matchId, homeGoals: home, awayGoals: away });
}

export function putPick(
  person: Call,
  { id }: Pick<Pool, 'id'>,
  match: Pick<Match, 'id' | 'homeTeam' | 'awayTeam'>,
  text: string
): ReturnType<Call> {
  return person('PUT', `/api/v1/pools/${id}/score-picks/${match.id}`, {
    homeTeamId: match.homeTeam?.id,
    awayTeamId: match.awayTeam?.id,
    ...scoreOf(text),
  });
}

export async function addResult(
  { db }: Pick<App, 'db'>,
  matchId: string,
  text: string
): Promise<void> {
  const { home, away } = scoreOf(text);
  await db.insert(results).values({ matchId, homeGoals: home, awayGoals: away });
}

export function putResult(
  keeper: Call,
  matchId: string,
  ninety: string,
  { extraTime, shootOut }: Ending = {}
): ReturnType<Call> {
  return keeper('PUT', `/api/v1/matches/${matchId}/result`, {
    afterNinetyMinutes: scoreOf(ninety),
    afterExtraTime: extraTime === undefined ? null : scoreOf(extraTime),
    shootOut: shootOut === undefined ? null : scoreOf(shootOut),
    bestPlayerId: null,
  });
}

export async function saveResult(...result: Parameters<typeof putResult>): Promise<void> {
  expect((await putResult(...result)).statusCode).toBe(200);
}
