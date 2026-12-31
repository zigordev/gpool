import { Card, PageHeader, PageSection } from '@zigordev/ui';
import { getTranslations } from 'next-intl/server';
import { Fragment } from 'react';
import { poolPath } from '../../../../../../lib/pools.ts';
import { changesOf, requirePool, rulesOf } from '../../../../../../lib/pools-api.ts';
import { crumbs } from '../../../crumbs.tsx';
import page from '../../../layout.module.css';
import { EditLink } from '../edit-link.tsx';
import { LockRule } from '../lock-rule.tsx';
import { PoolTitle } from '../pool-title.tsx';
import { LastChanged } from './last-changed.tsx';
import { MatchScoreLines } from './match-score-lines.tsx';

export const dynamic = 'force-dynamic';

interface RulesProps {
  readonly params: Promise<{ readonly pool: string }>;
}

export default async function Rules({ params }: RulesProps) {
  const pool = await requirePool((await params).pool, '/rules');
  const [rules, { items: changes }] = await Promise.all([
    rulesOf(pool.id),
    changesOf(pool.id, { limit: 1, kind: 'rules_changed' }),
  ]);
  const nav = await getTranslations('nav');
  const locks = await getTranslations('locks');
  const t = await getTranslations('rules');
  return (
    <>
      <PoolTitle pool={pool} names={[t('title')]} />
      <PageHeader
        breadcrumbs={
          await crumbs([{ href: poolPath(pool.shortId), label: nav('pool') }], t('title'))
        }
        title={t('title')}
        description={
          <>
            {t('what')}
            {changes.map((change) => (
              <Fragment key={change.id}>
                {' '}
                <LastChanged change={change} />
              </Fragment>
            ))}
          </>
        }
        end={pool.role === 'admin' ? <EditLink shortId={pool.shortId} what="rules" /> : undefined}
      />
      <PageSection title={t('matchScores')}>
        <Card>
          <MatchScoreLines rules={rules} />
        </Card>
        <p className={page.hint}>{t('bestLine')}</p>
      </PageSection>
      <PageSection
        title={locks('title')}
        end={pool.role === 'admin' ? <EditLink shortId={pool.shortId} what="locks" /> : null}
      >
        <p>
          <LockRule picksLock={pool.picksLock} />
        </p>
        <p className={page.hint}>{locks('fromNextRound')}</p>
      </PageSection>
      <PageSection title={t('ties')}>
        <p>{rules.matchScores.exactScore > 0 ? t('tiesText') : t('tiesWithoutExact')}</p>
      </PageSection>
    </>
  );
}
