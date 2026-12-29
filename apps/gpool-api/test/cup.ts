import type { Database } from '@zigordev/events';
import { eq, sql } from 'drizzle-orm';
import { expect } from 'vitest';
import type { App } from '../src/app.ts';
import { seasons } from '../src/db/schema.ts';
import type { Match } from '../src/features/matches/schemas.ts';
import type { RoundKind } from '../src/features/seasons/formats.ts';
import { lockSeason } from '../src/features/seasons/lock.ts';
import type { SeasonDetail } from '../src/features/seasons/schemas.ts';
import type { Team } from '../src/features/teams/schemas.ts';
import type { Call } from './signed-in.ts';

const groups = {
  A: ['Spain', 'Croatia', 'Italy', 'Albania'],
  B: ['Germany', 'Scotland', 'Hungary', 'Switzerland'],
} as const;

export type CupTeam = (typeof groups)[keyof typeof groups][number];

export interface NewMatch {
  readonly matchId: string | null;
  readonly roundId: string;
  readonly kickOff: string;
  readonly homeTeamId: string | null;
  readonly awayTeamId: string | null;
}

export interface Cup {
  readonly season: SeasonDetail;
  readonly team: (name: CupTeam) => Team;
  readonly round: (kind: RoundKind, position?: number) => string;
  readonly planned: (
    roundId: string,
    teams: readonly [CupTeam | null, CupTeam | null],
    kickOff: string
  ) => NewMatch;
  readonly save: (...matches: NewMatch[]) => Promise<Match[]>;
}

interface Pair {
  readonly call: () => ReturnType<Call>;
  readonly change: (tx: Database) => Promise<unknown>;
}

interface Meeting {
  readonly before: (tx: Database) => Promise<unknown>;
  readonly call: () => ReturnType<Call>;
  readonly after?: (tx: Database) => Promise<unknown>;
}

export function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 3_600_000).toISOString();
}

async function answer<T>(calling: ReturnType<Call>, status: number): Promise<T> {
  const response = await calling;
  if (response.statusCode !== status) {
    throw new Error(`Answered ${response.statusCode}: ${response.body}`);
  }
  return response.json() as T;
}

export async function addCup(keeper: Call, name = '2028'): Promise<Cup> {
  const season = await answer<SeasonDetail>(
    keeper('POST', '/api/v1/seasons', {
      competitionNames: { en: `Test Cup ${name}`, es: `Copa de prueba ${name}` },
      name,
      format: { teams: 16, thirdPlace: true },
    }),
    201
  );
  const [table] = season.stages;
  const { items } = await answer<{ items: Team[] }>(
    keeper('POST', `/api/v1/seasons/${season.id}/teams`, {
      teams: Object.entries(groups).flatMap(([letter, teams]) =>
        teams.map((team) => ({
          groupId: table?.groups.find((group) => group.name === letter)?.id,
          names: { en: team, es: team },
        }))
      ),
    }),
    201
  );

  function team(name: CupTeam): Team {
    return items.find(({ names }) => names.en === name) as Team;
  }

  return {
    season,
    team,
    round(kind, position = 1) {
      const rounds = season.stages.flatMap((stage) => stage.rounds);
      return rounds.filter((round) => round.kind === kind)[position - 1]?.id as string;
    },
    planned: (roundId, [home, away], kickOff) => ({
      matchId: null,
      roundId,
      kickOff,
      homeTeamId: home === null ? null : team(home).id,
      awayTeamId: away === null ? null : team(away).id,
    }),
    save: async (...matches) =>
      (
        await answer<{ items: Match[] }>(
          keeper('POST', `/api/v1/seasons/${season.id}/save-matches`, { matches }),
          200
        )
      ).items,
  };
}

async function waitingForLock(db: App['db']): Promise<unknown> {
  const { rows } = await db.execute(
    sql`SELECT count(*)::int AS waiting FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`
  );
  return rows[0]?.waiting;
}

async function whileOpen(
  db: App['db'],
  { before, call, after }: Meeting
): Promise<Awaited<ReturnType<Call>>> {
  const calls: ReturnType<Call>[] = [];
  await db.transaction(async (tx) => {
    await before(tx);
    calls.push(call());
    await expect.poll(async () => waitingForLock(db)).toBe(1);
    await after?.(tx);
  });
  const [answered] = await Promise.all(calls);
  return answered as Awaited<ReturnType<Call>>;
}

export async function whileSeasonChanges(
  { db }: Pick<App, 'db'>,
  seasonId: string,
  { call, change }: Pair
): Promise<Awaited<ReturnType<Call>>> {
  return whileOpen(db, { before: (tx) => lockSeason(tx, seasonId), call, after: change });
}

export async function whileSeasonGoes(
  { db }: Pick<App, 'db'>,
  seasonId: string,
  call: () => ReturnType<Call>
): Promise<Awaited<ReturnType<Call>>> {
  const before = async (tx: Database) => tx.delete(seasons).where(eq(seasons.id, seasonId));
  return whileOpen(db, { before, call });
}

export async function clearMatchData({ db }: Pick<App, 'db'>): Promise<void> {
  for (const table of ['pools', 'matches', 'seasons', 'competitions']) {
    await db.execute(sql`DELETE FROM ${sql.identifier(table)}`);
  }
}
