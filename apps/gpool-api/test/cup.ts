import type { Database } from '@zigordev/events';
import { eq, sql } from 'drizzle-orm';
import type { App } from '../src/app.ts';
import { seasons } from '../src/db/schema.ts';
import type { Match } from '../src/features/matches/schemas.ts';
import type { RoundKind, Tournament } from '../src/features/seasons/formats.ts';
import { lockSeason } from '../src/features/seasons/lock.ts';
import { seasonsRepository } from '../src/features/seasons/repository.ts';
import type { SeasonDetail } from '../src/features/seasons/schemas.ts';
import type { Team } from '../src/features/teams/schemas.ts';
import { whileOpen } from './locks.ts';
import type { Call } from './signed-in.ts';

const groups = {
  A: ['Spain', 'Croatia', 'Italy', 'Albania'],
  B: ['Germany', 'Scotland', 'Hungary', 'Switzerland'],
} as const;

export type CupTeam = (typeof groups)[keyof typeof groups][number];

export interface NewMatch {
  readonly matchId: string | null;
  readonly roundId: string;
  readonly number: number | null;
  readonly kickOff: string;
  readonly homeTeamId: string | null;
  readonly awayTeamId: string | null;
  readonly homeOrigin: string | null;
  readonly awayOrigin: string | null;
}

export interface Cup<Name extends string = CupTeam> {
  readonly season: SeasonDetail;
  readonly team: (name: Name) => Team;
  readonly round: (kind: RoundKind, position?: number) => string;
  readonly planned: (
    roundId: string,
    teams: readonly [Name | null, Name | null],
    kickOff: string
  ) => NewMatch;
  readonly save: (...matches: NewMatch[]) => Promise<Match[]>;
}

export interface NewCup<Name extends string> {
  readonly name: string;
  readonly size: Tournament['teams'];
  readonly groups: Readonly<Record<string, readonly Name[]>>;
}

interface Pair {
  readonly call: () => ReturnType<Call>;
  readonly change: (tx: Database) => Promise<unknown>;
}

export function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 3_600_000).toISOString();
}

export function inHours(hours: number): string {
  return hoursAgo(-hours);
}

export async function addMatch(
  cup: Cup,
  kickOff: string,
  roundId = cup.round('matchday'),
  teams: readonly [CupTeam, CupTeam] = ['Spain', 'Croatia']
): Promise<Match> {
  const [match] = await cup.save(cup.planned(roundId, teams, kickOff));
  return match as Match;
}

export async function addPlayedMatch(
  cup: Cup,
  ...where: [roundId?: string, teams?: readonly [CupTeam, CupTeam]]
): Promise<string> {
  return (await addMatch(cup, hoursAgo(3), ...where)).id;
}

async function answer<T>(calling: ReturnType<Call>, status: number): Promise<T> {
  const response = await calling;
  if (response.statusCode !== status) {
    throw new Error(`Answered ${response.statusCode}: ${response.body}`);
  }
  return response.json() as T;
}

export async function addCupWith<Name extends string>(
  keeper: Call,
  { name, size, groups }: NewCup<Name>
): Promise<Cup<Name>> {
  const season = await answer<SeasonDetail>(
    keeper('POST', '/api/v1/seasons', {
      competitionNames: { en: `Test Cup ${name}`, es: `Copa de prueba ${name}` },
      name,
      format: { teams: size, thirdPlace: true },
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

  function team(name: Name): Team {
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
      number: null,
      kickOff,
      homeTeamId: home === null ? null : team(home).id,
      awayTeamId: away === null ? null : team(away).id,
      homeOrigin: null,
      awayOrigin: null,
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

export function addCup(keeper: Call, name = '2028'): Promise<Cup> {
  return addCupWith(keeper, { name, size: 16, groups });
}

export async function addLeague({ db }: Pick<App, 'db'>, keeper: Call): Promise<SeasonDetail> {
  const seasonId = await seasonsRepository(db).create(
    { competitionNames: { en: 'First Division', es: 'Primera División' }, name: '2028-29' },
    {
      teamCount: 4,
      stages: [
        {
          kind: 'table',
          groups: [{ name: null, teamCount: 4 }],
          rounds: [{ kind: 'matchday', matchCount: 2 }],
        },
      ],
    }
  );
  return answer<SeasonDetail>(keeper('GET', `/api/v1/seasons/${seasonId}`), 200);
}

export async function whileSeasonChanges(
  app: Pick<App, 'db'>,
  seasonId: string,
  { call, change }: Pair
): Promise<Awaited<ReturnType<Call>>> {
  const [answered] = await whileOpen(app, {
    before: (tx) => lockSeason(tx, seasonId),
    calls: [call],
    after: change,
  });
  return answered;
}

export async function whileSeasonGoes(
  app: Pick<App, 'db'>,
  seasonId: string,
  call: () => ReturnType<Call>
): Promise<Awaited<ReturnType<Call>>> {
  const [answered] = await whileOpen(app, {
    before: async (tx) => tx.delete(seasons).where(eq(seasons.id, seasonId)),
    calls: [call],
  });
  return answered;
}

export async function clearMatchData({ db }: Pick<App, 'db'>): Promise<void> {
  for (const table of ['pools', 'matches', 'seasons', 'competitions']) {
    await db.execute(sql`DELETE FROM ${sql.identifier(table)}`);
  }
}
