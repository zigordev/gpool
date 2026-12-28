import type { operations } from 'gpool-api-client';
import type { Locale } from '../i18n/locales.ts';

type AnswerOf<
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
export type LineProblem = TeamsReading['problems'][number];

export const longest = { competition: 80, season: 20, team: 60 } as const;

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

export function groupsOf(season: Pick<SeasonDetail, 'stages'>): Group[] {
  return season.stages.flatMap((stage) => stage.groups);
}
