import { EmptyState, Icon } from '@zigordev/ui';
import { getTranslations } from 'next-intl/server';
import { requirePool } from '../../../../../lib/pools-api.ts';
import { poolHeader } from '../pool-header.tsx';

export const dynamic = 'force-dynamic';

interface MatchesProps {
  readonly params: Promise<{ readonly pool: string }>;
}

export default async function Matches({ params }: MatchesProps) {
  const pool = await requirePool((await params).pool, '/matches');
  const nav = await getTranslations('nav');
  const t = await getTranslations('places');
  return (
    <>
      {await poolHeader(pool, nav('matches'))}
      <EmptyState
        icon={<Icon name="calendar-days" />}
        title={t('emptyTitle')}
        description={t('matches')}
      />
    </>
  );
}
