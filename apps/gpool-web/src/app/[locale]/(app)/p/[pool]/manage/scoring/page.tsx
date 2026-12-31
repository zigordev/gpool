import { Alert, PageHeader } from '@zigordev/ui';
import { getLocale, getTranslations } from 'next-intl/server';
import { redirect } from '../../../../../../../i18n/navigation.ts';
import { poolPath } from '../../../../../../../lib/pools.ts';
import { requirePool, ruleSets, rulesOf } from '../../../../../../../lib/pools-api.ts';
import { crumbs } from '../../../../crumbs.tsx';
import { PoolTitle } from '../../pool-title.tsx';
import { EditPoints } from './edit-points.client.tsx';

export const dynamic = 'force-dynamic';

interface ScoringProps {
  readonly params: Promise<{ readonly pool: string }>;
}

export default async function Scoring({ params }: ScoringProps) {
  const pool = await requirePool((await params).pool, '/manage/scoring');
  const { id, shortId, role } = pool;
  if (role !== 'admin') {
    redirect({ href: poolPath(shortId, '/rules'), locale: await getLocale() });
  }
  const [rules, sets] = await Promise.all([rulesOf(id), ruleSets()]);
  const nav = await getTranslations('nav');
  const t = await getTranslations('scoring');
  return (
    <>
      <PoolTitle pool={pool} names={[nav('scoring')]} />
      <PageHeader
        breadcrumbs={
          await crumbs([{ href: poolPath(shortId), label: nav('pool') }], nav('scoring'))
        }
        title={nav('scoring')}
        description={t('what')}
      />
      <Alert tone="info" title={t('everyRound')}>
        {t('everyRoundText')}
      </Alert>
      <EditPoints pool={{ id, shortId }} rules={rules} ruleSets={sets} />
    </>
  );
}
