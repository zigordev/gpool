import {
  Avatar,
  Card,
  EmptyState,
  Icon,
  LinkButton,
  List,
  ListRow,
  PageHeader,
  Pill,
} from '@zigordev/ui';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { requireUser } from '../../../../lib/auth.ts';
import { Link } from '../../../../lib/link.ts';
import { poolHome } from '../../../../lib/pools.ts';
import { myPools } from '../../../../lib/pools-api.ts';
import { titleOf } from '../../../../lib/seasons.ts';
import { pageMetadata } from '../../page-metadata.ts';
import { LivePage } from '../live-page.client.tsx';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('pools');
  return pageMetadata(t('title'));
}

export default async function Pools() {
  await requireUser('/pools');
  const pools = await myPools();
  const t = await getTranslations('pools');
  const locale = await getLocale();
  const ways = (
    <>
      <LinkButton render={<Link href="/pools/join" />} variant="outline" tone="neutral">
        {t('join')}
      </LinkButton>
      <LinkButton render={<Link href="/pools/new" />}>{t('make')}</LinkButton>
    </>
  );
  return (
    <>
      <LivePage key={pools.map(({ shortId }) => shortId).join()} />
      <PageHeader title={t('title')} end={pools.length === 0 ? null : ways} />
      {pools.length === 0 ? (
        <EmptyState
          icon={<Icon name="users" />}
          title={t('emptyTitle')}
          description={t('emptyText')}
          actions={ways}
        />
      ) : (
        <Card>
          <List>
            {pools.map((pool) => (
              <ListRow
                key={pool.id}
                render={<Link href={poolHome(pool.shortId)} />}
                lead={<Avatar name={pool.name} shape="square" />}
                title={pool.name}
                detail={`${titleOf(pool.season, locale)} · ${t('members', { count: pool.memberCount })}`}
                end={pool.role === 'admin' ? <Pill tone="neutral">{t('admin')}</Pill> : null}
              />
            ))}
          </List>
        </Card>
      )}
    </>
  );
}
