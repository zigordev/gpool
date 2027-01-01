import { Alert, PageHeader } from '@zigordev/ui';
import { getLocale, getTranslations } from 'next-intl/server';
import { redirect } from '../../../../../../../i18n/navigation.ts';
import { type Pool, poolPath, rulesFor } from '../../../../../../../lib/pools.ts';
import { requirePool, roundsOf, ruleSets, rulesOf } from '../../../../../../../lib/pools-api.ts';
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
  const [rules, sets, rounds] = await Promise.all([rulesOf(id), ruleSets(), roundsOf(id)]);
  const knockout = rounds.filter(({ stage }) => stage === 'knockout').map(({ kind }) => kind);
  const games: Pool['games'] =
    knockout.length === 0 ? ['match_scores'] : ['match_scores', 'bracket'];
  const nav = await getTranslations('nav');
  const t = await getTranslations('scoring');
  return (
    <>
      <PoolTitle pool={pool} names={[t('title')]} />
      <PageHeader
        breadcrumbs={await crumbs([{ href: poolPath(shortId), label: nav('pool') }], t('title'))}
        title={t('title')}
        description={t('what')}
      />
      <Alert tone="info" title={t('everyRound')}>
        {t('everyRoundText')}
      </Alert>
      <EditPoints
        pool={{ id, shortId }}
        rules={rules}
        ruleSets={sets.map((set) => ({ ...set, rules: rulesFor(set.rules, { games }) }))}
        knockout={knockout}
      />
    </>
  );
}
