'use client';

import { AppNav, type Place, SideNav } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { usePathname } from '../../../i18n/navigation.ts';
import { Link } from '../../../lib/link.ts';
import { poolPath, shortIdIn } from '../../../lib/pools.ts';

export interface OwnPool {
  readonly shortId: string;
  readonly requestCount: number | null;
  readonly missingPicks: number;
}

export interface NavigationProps {
  readonly ownPools: readonly OwnPool[];
  readonly open: boolean | undefined;
}

function link(place: Place) {
  return <Link href={place.href} />;
}

export function Navigation({ ownPools, open }: NavigationProps) {
  const t = useTranslations('nav');
  const pools = useTranslations('pools');
  const picks = useTranslations('picks');
  const pathname = usePathname();
  const current = shortIdIn(pathname);
  const pool = ownPools.find(({ shortId }) => shortId === current);
  if (pool === undefined) {
    return null;
  }
  const { shortId, requestCount, missingPicks } = pool;
  const badge =
    requestCount === null
      ? undefined
      : { count: requestCount, label: pools('asking', { count: requestCount }) };
  const own: Place = { href: poolPath(shortId), label: t('pool'), icon: 'users' };
  const places: readonly Place[] = [
    { href: poolPath(shortId, '/matches'), label: t('matches'), icon: 'calendar-days' },
    {
      href: poolPath(shortId, '/picks'),
      label: t('picks'),
      icon: 'list-checks',
      badge: { count: missingPicks, label: picks('missing', { count: missingPicks }) },
    },
    { href: poolPath(shortId, '/standings'), label: t('standings'), icon: 'trophy' },
  ];
  const members: Place = {
    href: poolPath(shortId, '/members'),
    label: t('members'),
    icon: 'user-plus',
    badge,
  };
  const settings: Place = {
    href: poolPath(shortId, '/manage/settings'),
    label: t('settings'),
    icon: 'settings',
  };
  const scoring: Place = {
    href: poolPath(shortId, '/manage/scoring'),
    label: t('scoring'),
    icon: 'sliders-horizontal',
  };
  const locks: Place = {
    href: poolPath(shortId, '/manage/locks'),
    label: t('locks'),
    icon: 'lock',
  };
  return (
    <>
      <AppNav
        label={t('label')}
        places={[...places, { ...own, badge }]}
        pathname={pathname}
        rail={false}
        renderLink={link}
      />
      <SideNav
        label={t('label')}
        toggleLabel={t('toggle')}
        groups={[
          { places: [...places, own] },
          ...(requestCount === null
            ? []
            : [{ label: t('manage'), places: [settings, members, scoring, locks] }]),
        ]}
        pathname={pathname}
        defaultOpen={open}
        renderLink={link}
      />
    </>
  );
}
