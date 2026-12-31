import { Alert, PageHeader } from '@zigordev/ui';
import { getLocale, getTranslations } from 'next-intl/server';
import { redirect } from '../../../../../../../i18n/navigation.ts';
import { poolPath } from '../../../../../../../lib/pools.ts';
import { requirePool } from '../../../../../../../lib/pools-api.ts';
import { crumbs } from '../../../../crumbs.tsx';
import { PoolTitle } from '../../pool-title.tsx';
import { EditLocks } from './edit-locks.client.tsx';

export const dynamic = 'force-dynamic';

interface LocksProps {
  readonly params: Promise<{ readonly pool: string }>;
}

export default async function Locks({ params }: LocksProps) {
  const pool = await requirePool((await params).pool, '/manage/locks');
  const { id, shortId, role, picksLock } = pool;
  if (role !== 'admin') {
    redirect({ href: poolPath(shortId, '/rules'), locale: await getLocale() });
  }
  const nav = await getTranslations('nav');
  const t = await getTranslations('locks');
  return (
    <>
      <PoolTitle pool={pool} names={[t('title')]} />
      <PageHeader
        breadcrumbs={await crumbs([{ href: poolPath(shortId), label: nav('pool') }], t('title'))}
        title={t('title')}
        description={t('what')}
      />
      <Alert tone="info" title={t('nextRound')}>
        {t('nextRoundText')}
      </Alert>
      <EditLocks pool={{ id, shortId, picksLock }} />
    </>
  );
}
