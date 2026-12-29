import { EmptyState, Icon } from '@zigordev/ui';
import { getTranslations } from 'next-intl/server';
import { requirePool } from '../../../../../lib/pools-api.ts';
import { poolHeader } from '../pool-header.tsx';

export const dynamic = 'force-dynamic';

interface StandingsProps {
  readonly params: Promise<{ readonly pool: string }>;
}

export default async function Standings({ params }: StandingsProps) {
  const pool = await requirePool((await params).pool, '/standings');
  const nav = await getTranslations('nav');
  const t = await getTranslations('places');
  return (
    <>
      {await poolHeader(pool, nav('standings'))}
      <EmptyState
        icon={<Icon name="trophy" />}
        title={t('emptyTitle')}
        description={t('standings')}
      />
    </>
  );
}
