import { Breadcrumbs, type PageLink } from '@zigordev/ui';
import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '../../../lib/link.ts';
import { type Season, type Team, teamPath, titleOf } from '../../../lib/seasons.ts';

type SeasonOnTrail = Pick<Season, 'id' | 'name' | 'competition'>;

export interface TrailOptions {
  readonly season?: SeasonOnTrail | undefined;
  readonly team?: Pick<Team, 'id' | 'names'> | undefined;
  readonly current: string;
}

export async function trail({ season, team, current }: TrailOptions) {
  const nav = await getTranslations('nav');
  const data = await getTranslations('data');
  const locale = await getLocale();
  const links: PageLink[] = [{ href: '/data', label: data('title') }];
  if (season !== undefined) {
    links.push({ href: `/data/${season.id}`, label: titleOf(season, locale) });
    if (team !== undefined) {
      links.push({ href: teamPath(season.id, team.id), label: team.names[locale] });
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
