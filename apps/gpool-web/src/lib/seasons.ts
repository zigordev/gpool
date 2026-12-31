import type { operations } from 'gpool-api-client';
import type { Locale } from '../i18n/locales.ts';

export type AnswerOf<
  Operation extends { readonly responses: { readonly 200: { readonly content: unknown } } },
> = Operation['responses'][200]['content'] extends { readonly 'application/json': infer Body }
  ? Body
  : never;

export type SeasonsPage = AnswerOf<operations['listSeasons']>;
export type Season = SeasonsPage['items'][number];
export type SeasonDetail = AnswerOf<operations['getSeason']>;
export type Stage = SeasonDetail['stages'][number];
export type Group = Stage['groups'][number];
export type Round = Stage['rounds'][number];
export type Team = SeasonDetail['teams'][number];
export type Names = Team['names'];
export type TeamsReading = AnswerOf<operations['readTeams']>;
export type TeamProblem = TeamsReading['problems'][number];
export type TeamDetail = AnswerOf<operations['getTeam']>;
export type Player = TeamDetail['players'][number];
export type Position = Player['position'];
export type PlayersReading = AnswerOf<operations['readPlayers']>;
export type PlayerProblem = PlayersReading['problems'][number];
export type RoundDetail = AnswerOf<operations['getRound']>;
export type MatchDetail = AnswerOf<operations['getMatch']>;
export type Match = SeasonDetail['matchesWithoutResult'][number];
export type Result = NonNullable<Match['result']>;
export type BracketFlaw = NonNullable<SeasonDetail['bracket']>['flaws'][number];
export type MatchesReading = AnswerOf<operations['readMatches']>;
export type MatchProblem = MatchesReading['problems'][number];
export type ReadMatch = MatchesReading['matches'][number];

export const longest = { competition: 80, season: 20, team: 60, player: 60 } as const;

export const positions = [
  'goalkeeper',
  'defender',
  'midfielder',
  'forward',
] as const satisfies readonly Position[];

export const sizes = { '16': 16, '24': 24, '32': 32, '48': 48 } as const;

export type Size = keyof typeof sizes;

export function sizeOf(teamCount: number): Size | undefined {
  return (Object.keys(sizes) as Size[]).find((size) => sizes[size] === teamCount);
}

export function titleOf(season: Pick<Season, 'name' | 'competition'>, locale: Locale): string {
  return `${season.competition.names[locale]} ${season.name}`;
}

export function otherNameOf(names: Names, locale: Locale): string | undefined {
  const other = names[locale === 'en' ? 'es' : 'en'];
  return other === names[locale] ? undefined : other;
}

export function teamPath(seasonId: string, teamId: string): string {
  return `/data/${seasonId}/teams/${teamId}`;
}

export function roundPath(seasonId: string, roundId: string): string {
  return `/data/${seasonId}/rounds/${roundId}`;
}

export function matchPath(seasonId: string, matchId: string): string {
  return `/data/${seasonId}/matches/${matchId}`;
}

export function roundsOf({ stages }: Pick<SeasonDetail, 'stages'>): Round[] {
  return stages.flatMap(({ rounds }) => rounds);
}

export function groupsOf({ stages }: Pick<SeasonDetail, 'stages'>): Group[] {
  return stages[0]?.groups ?? [];
}
