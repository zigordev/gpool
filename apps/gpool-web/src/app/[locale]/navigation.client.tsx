'use client';

import { AppNav, type Place, SideNav } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { usePathname } from '../../i18n/navigation.ts';
import { Link } from '../../lib/link.ts';
import { poolPath, shortIdIn } from '../../lib/pools.ts';

export interface NavigationProps {
  readonly pools: readonly string[];
  readonly open: boolean | undefined;
}

function link(place: Place) {
  return <Link href={place.href} />;
}

export function Navigation({ pools, open }: NavigationProps) {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const pool = shortIdIn(pathname);
  if (pool === undefined || !pools.includes(pool)) {
    return null;
  }
  const places: readonly Place[] = [
    { href: poolPath(pool, '/matches'), label: t('matches'), icon: 'calendar-days' },
    { href: poolPath(pool, '/picks'), label: t('picks'), icon: 'list-checks' },
    { href: poolPath(pool, '/standings'), label: t('standings'), icon: 'trophy' },
    { href: poolPath(pool), label: t('pool'), icon: 'users' },
  ];
  return (
    <>
      <AppNav
        label={t('label')}
        places={places}
        pathname={pathname}
        rail={false}
        renderLink={link}
      />
      <SideNav
        label={t('label')}
        toggleLabel={t('toggle')}
        groups={[{ places }]}
        pathname={pathname}
        defaultOpen={open}
        renderLink={link}
      />
    </>
  );
}
