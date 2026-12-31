import type { Locale } from '../i18n/locales.ts';
import { type Origin, originIn, shortOrigin } from './origins.ts';
import type { Team } from './seasons.ts';

type Side = Pick<Team, 'names'> | null;

export interface Meeting {
  readonly homeTeam: Side;
  readonly awayTeam: Side;
  readonly homeOrigin: string | null;
  readonly awayOrigin: string | null;
}

export interface OpenWords {
  readonly one: string;
  readonly both: string;
  readonly from: (origin: Origin) => string;
}

export function titleOfMatch(meeting: Meeting, locale: Locale, open: OpenWords): string {
  const nameOf = (team: Side, origin: string | null) =>
    team?.names[locale] ?? (origin === null ? undefined : open.from(originIn(origin)));
  const names = [
    nameOf(meeting.homeTeam, meeting.homeOrigin),
    nameOf(meeting.awayTeam, meeting.awayOrigin),
  ];
  return names.every((name) => name === undefined)
    ? open.both
    : names.map((name) => name ?? open.one).join(' – ');
}

export function originsOfTeams(meeting: Meeting): string | null {
  const { homeTeam, awayTeam, homeOrigin, awayOrigin } = meeting;
  if ((homeTeam === null && awayTeam === null) || homeOrigin === null || awayOrigin === null) {
    return null;
  }
  return [homeOrigin, awayOrigin].map(shortOrigin).join('\u00a0–\u00a0');
}
