import type { PageLink } from '@zigordev/ui';
import { getLocale, getTranslations } from 'next-intl/server';
import { roundNames } from '../../../../lib/round-names.ts';
import {
  matchPath,
  type Round,
  roundPath,
  type Season,
  type Team,
  teamPath,
  titleOf,
} from '../../../../lib/seasons.ts';
import { PageTitle } from '../../page-title.tsx';
import { crumbs } from '../crumbs.tsx';

type SeasonOnTrail = Pick<Season, 'id' | 'name' | 'competition'>;

export interface TrailOptions {
  readonly season?: SeasonOnTrail | undefined;
  readonly team?: Pick<Team, 'id' | 'names'> | undefined;
  readonly round?: Pick<Round, 'id' | 'kind' | 'position'> | undefined;
  readonly match?: { readonly id: string; readonly title: string } | undefined;
  readonly current: string;
}

export async function trail({ season, team, round, match, current }: TrailOptions) {
  const data = await getTranslations('data');
  const locale = await getLocale();
  const links: PageLink[] = [];
  if (season !== undefined) {
    links.push({ href: `/data/${season.id}`, label: titleOf(season, locale) });
    if (team !== undefined) {
      links.push({ href: teamPath(season.id, team.id), label: team.names[locale] });
    }
    if (round !== undefined) {
      const nameOf = await roundNames();
      links.push({ href: roundPath(season.id, round.id), label: nameOf(round) });
    }
    if (match !== undefined) {
      links.push({ href: matchPath(season.id, match.id), label: match.title });
    }
  }
  const names = [current, ...links.map(({ label }) => label).toReversed()];
  return (
    <>
      <PageTitle>{names.join(' · ')}</PageTitle>
      {await crumbs([{ href: '/data', label: data('title') }, ...links], current)}
    </>
  );
}
