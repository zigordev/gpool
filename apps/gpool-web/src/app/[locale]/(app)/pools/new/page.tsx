import { EmptyState, Icon, PageHeader } from '@zigordev/ui';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { requireUser } from '../../../../../lib/auth.ts';
import { openSeasons, ruleSets } from '../../../../../lib/pools-api.ts';
import { pageMetadata } from '../../../page-metadata.ts';
import { crumbs } from '../../crumbs.tsx';
import { MakePool } from './make-pool.client.tsx';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('pools');
  return pageMetadata(t('make'));
}

export default async function NewPool() {
  await requireUser('/pools/new');
  const [seasons, sets] = await Promise.all([openSeasons(), ruleSets()]);
  const pools = await getTranslations('pools');
  const t = await getTranslations('poolForm');
  return (
    <>
      <PageHeader
        breadcrumbs={await crumbs([{ href: '/pools', label: pools('title') }], pools('make'))}
        title={pools('make')}
      />
      {seasons.length === 0 ? (
        <EmptyState
          icon={<Icon name="trophy" />}
          title={t('emptyTitle')}
          description={t('emptyText')}
        />
      ) : (
        <MakePool
          seasons={seasons.map(({ id, name, competition, games }) => ({
            id,
            name,
            competition,
            games,
          }))}
          ruleSets={sets}
        />
      )}
    </>
  );
}
