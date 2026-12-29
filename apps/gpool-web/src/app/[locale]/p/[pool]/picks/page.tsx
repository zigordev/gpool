import { EmptyState, Icon } from '@zigordev/ui';
import { getTranslations } from 'next-intl/server';
import { requirePool } from '../../../../../lib/pools-api.ts';
import { poolHeader } from '../pool-header.tsx';

export const dynamic = 'force-dynamic';

interface PicksProps {
  readonly params: Promise<{ readonly pool: string }>;
}

export default async function Picks({ params }: PicksProps) {
  const pool = await requirePool((await params).pool, '/picks');
  const nav = await getTranslations('nav');
  const t = await getTranslations('places');
  return (
    <>
      {await poolHeader(pool, nav('picks'))}
      <EmptyState
        icon={<Icon name="list-checks" />}
        title={t('emptyTitle')}
        description={t('picks')}
      />
    </>
  );
}
