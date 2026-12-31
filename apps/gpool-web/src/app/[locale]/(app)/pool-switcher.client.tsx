'use client';

import { GroupSwitcher, type PageLink } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { usePathname } from '../../../i18n/navigation.ts';
import { Link } from '../../../lib/link.ts';
import { poolHome, shortIdIn } from '../../../lib/pools.ts';

export interface ListedPool {
  readonly shortId: string;
  readonly name: string;
  readonly competition: string;
  readonly admin: boolean;
  readonly missingPicks: number;
}

export interface PoolSwitcherProps {
  readonly pools: readonly ListedPool[];
}

function link({ href }: PageLink) {
  return <Link href={href} />;
}

export function PoolSwitcher({ pools }: PoolSwitcherProps) {
  const t = useTranslations('pools');
  const picks = useTranslations('picks');
  const current = shortIdIn(usePathname());
  return (
    <GroupSwitcher
      label={t('switch')}
      title={t('title')}
      closeLabel={t('close')}
      groups={pools.map(({ shortId, name, competition, admin, missingPicks }) => ({
        href: poolHome(shortId),
        label: name,
        detail:
          missingPicks === 0
            ? competition
            : `${competition} · ${picks('missing', { count: missingPicks })}`,
        ...(admin ? { status: { label: t('admin') } } : {}),
      }))}
      current={current === undefined ? '' : poolHome(current)}
      actions={[
        { href: '/pools/join', label: t('join'), icon: 'link' },
        { href: '/pools/new', label: t('make'), icon: 'plus' },
      ]}
      renderLink={link}
    />
  );
}
