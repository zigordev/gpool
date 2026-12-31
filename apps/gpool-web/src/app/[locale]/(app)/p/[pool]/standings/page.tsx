import { EmptyState, Icon, PageSection, Segment, SegmentedControl } from '@zigordev/ui';
import { getTranslations } from 'next-intl/server';
import { Link } from '../../../../../../lib/link.ts';
import { poolPath } from '../../../../../../lib/pools.ts';
import { requirePool, roundsOf, rulesOf, standingsOf } from '../../../../../../lib/pools-api.ts';
import { pathTo, standingPage } from '../../../../../../lib/round-choice.ts';
import { roundNames } from '../../../../../../lib/round-names.ts';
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
  const { shortId } = pool;
  const [{ members, latestRound }, rules, rounds] = await Promise.all([
    standingsOf(pool.id),
    rulesOf(pool.id),
    byRound ? roundsOf(pool.id) : [],
  ]);
  const nameOf = await roundNames();
  const round = byRound && latestRound !== null ? nameOf(latestRound) : undefined;
  const nav = await getTranslations('nav');
  const t = await getTranslations('standings');
  return (
    <>
      {await poolHeader(pool, nav('standings'), round)}
      {latestRound === null ? (
        <EmptyState
          icon={<Icon name="trophy" />}
          title={t('emptyTitle')}
          description={t('emptyText')}
        />
      ) : (
        <>
          <SegmentedControl label={t('view')}>
            <Segment current={!byRound} render={<Link href={poolPath(shortId, overall)} />}>
              {t('overall')}
            </Segment>
            <Segment current={byRound} render={<Link href={poolPath(shortId, thisRound)} />}>
              {t('thisRound')}
            </Segment>
          </SegmentedControl>
          {byRound ? (
            <PageSection title={nameOf(latestRound)}>
              <Ranking
                members={latestRound.members}
                rules={rules}
                pathOf={(id) => pathTo(standingPage(id), { shortId, rounds }, latestRound)}
                gained
              />
            </PageSection>
          ) : (
            <Ranking
              members={members}
              rules={rules}
              pathOf={(id) => poolPath(shortId, standingPage(id).at)}
            />
          )}
          <p className={page.hint}>
            {rules.matchScores.exactScore > 0 ? t('ties') : t('tiesWithoutExact')}
          </p>
        </>
      )}
    </>
  );
}
