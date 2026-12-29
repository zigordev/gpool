import { EmptyState, Icon, PageSection, Segment, SegmentedControl } from '@zigordev/ui';
import { getTranslations } from 'next-intl/server';
import { Link } from '../../../../../lib/link.ts';
import { poolPath } from '../../../../../lib/pools.ts';
import { requirePool, rulesOf, standingsOf } from '../../../../../lib/pools-api.ts';
import { roundNames } from '../../../../../lib/round-names.ts';
import page from '../../../layout.module.css';
import { poolHeader } from '../pool-header.tsx';
import { Ranking } from './ranking.tsx';

export const dynamic = 'force-dynamic';

const overall = '/standings';
const thisRound = '/standings?view=round';

interface StandingsProps {
  readonly params: Promise<{ readonly pool: string }>;
  readonly searchParams: Promise<{ readonly view?: string | string[] }>;
}

export default async function Standings({ params, searchParams }: StandingsProps) {
  const byRound = (await searchParams).view === 'round';
  const pool = await requirePool((await params).pool, byRound ? thisRound : overall);
  const [{ members, latestRound }, rules] = await Promise.all([
    standingsOf(pool.id),
    rulesOf(pool.id),
  ]);
  const nameOf = await roundNames();
  const nav = await getTranslations('nav');
  const t = await getTranslations('standings');
  return (
    <>
      {await poolHeader(pool, nav('standings'))}
      {latestRound === null ? (
        <EmptyState
          icon={<Icon name="trophy" />}
          title={t('emptyTitle')}
          description={t('emptyText')}
        />
      ) : (
        <>
          <SegmentedControl label={t('view')}>
            <Segment current={!byRound} render={<Link href={poolPath(pool.shortId, overall)} />}>
              {t('overall')}
            </Segment>
            <Segment current={byRound} render={<Link href={poolPath(pool.shortId, thisRound)} />}>
              {t('thisRound')}
            </Segment>
          </SegmentedControl>
          {byRound ? (
            <PageSection title={nameOf(latestRound)}>
              <Ranking members={latestRound.members} rules={rules} gained />
            </PageSection>
          ) : (
            <Ranking members={members} rules={rules} />
          )}
          <p className={page.hint}>{t('ties')}</p>
        </>
      )}
    </>
  );
}
