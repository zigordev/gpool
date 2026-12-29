import { Card, PageHeader, PageSection } from '@zigordev/ui';
import { getTranslations } from 'next-intl/server';
import { poolPath } from '../../../../../lib/pools.ts';
import { requirePool, rulesOf } from '../../../../../lib/pools-api.ts';
import { crumbs } from '../../../crumbs.tsx';
import page from '../../../layout.module.css';
import { MatchScoreLines } from './match-score-lines.tsx';

export const dynamic = 'force-dynamic';

interface RulesProps {
  readonly params: Promise<{ readonly pool: string }>;
}

export default async function Rules({ params }: RulesProps) {
  const pool = await requirePool((await params).pool, '/rules');
  const rules = await rulesOf(pool.id);
  const nav = await getTranslations('nav');
  const t = await getTranslations('rules');
  return (
    <>
      <PageHeader
        breadcrumbs={
          await crumbs([{ href: poolPath(pool.shortId), label: nav('pool') }], t('title'))
        }
        title={t('title')}
        description={t('what')}
      />
      <PageSection title={t('matchScores')}>
        <Card>
          <MatchScoreLines rules={rules} />
        </Card>
        <p className={page.hint}>{t('bestLine')}</p>
      </PageSection>
      <PageSection title={t('ties')}>
        <p>{t('tiesText')}</p>
      </PageSection>
    </>
  );
}
