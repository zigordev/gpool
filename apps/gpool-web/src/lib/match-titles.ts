import type { Locale } from '../i18n/locales.ts';
import type { Team } from './seasons.ts';

type Side = Pick<Team, 'names'> | null;

export interface Meeting {
  readonly homeTeam: Side;
  readonly awayTeam: Side;
}

export interface OpenWords {
  readonly one: string;
  readonly both: string;
}

export function titleOfMatch(meeting: Meeting, locale: Locale, open: OpenWords): string {
  const { homeTeam, awayTeam } = meeting;
  if (homeTeam === null && awayTeam === null) {
    return open.both;
  }
  return [homeTeam, awayTeam].map((team) => team?.names[locale] ?? open.one).join(' – ');
}
