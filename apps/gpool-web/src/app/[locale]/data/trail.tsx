import { Breadcrumbs, type PageLink } from '@zigordev/ui';
import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '../../../lib/link.ts';
import { roundNames } from '../../../lib/round-names.ts';
import {
  matchPath,
  type Round,
  roundPath,
  type Season,
  type Team,
  teamPath,
  titleOf,
} from '../../../lib/seasons.ts';

type SeasonOnTrail = Pick<Season, 'id' | 'name' | 'competition'>;

export interface TrailOptions {
  readonly season?: SeasonOnTrail | undefined;
  readonly team?: Pick<Team, 'id' | 'names'> | undefined;
  readonly round?: Pick<Round, 'id' | 'kind' | 'position'> | undefined;
  readonly match?: { readonly id: string; readonly title: string } | undefined;
  readonly current: string;
}

export async function trail({ season, team, round, match, current }: TrailOptions) {
  const nav = await getTranslations('nav');
  const data = await getTranslations('data');
  const locale = await getLocale();
  const links: PageLink[] = [{ href: '/data', label: data('title') }];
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
  return (
    <Breadcrumbs
      label={nav('breadcrumbs')}
      links={links}
      current={current}
      renderLink={(link) => <Link href={link.href} />}
    />
  );
}
