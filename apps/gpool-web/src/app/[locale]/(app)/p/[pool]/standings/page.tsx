import { EmptyState, Icon, PageSection, Segment, SegmentedControl } from '@zigordev/ui';
import { getTranslations } from 'next-intl/server';
import { Link } from '../../../../../../lib/link.ts';
import { playsBracket, poolPath } from '../../../../../../lib/pools.ts';
import { requirePool, roundsOf, rulesOf, standingsOf } from '../../../../../../lib/pools-api.ts';
import { pathTo, standingPage } from '../../../../../../lib/round-choice.ts';
import { roundNames } from '../../../../../../lib/round-names.ts';
import page from '../../../layout.module.css';
import { poolHeader } from '../pool-header.tsx';
import { Ranking } from './ranking.tsx';

export const dynamic = 'force-dynamic';

const views = {
  overall: '/standings',
  round: '/standings?view=round',
  game: '/standings?view=game',
} as const;

type View = keyof typeof views;

interface StandingsProps {
  readonly params: Promise<{ readonly pool: string }>;
  readonly searchParams: Promise<{ readonly view?: string | string[] }>;
}

function viewIn(view: string | string[] | undefined): View {
  return view === 'round' || view === 'game' ? view : 'overall';
}

export default async function Standings({ params, searchParams }: StandingsProps) {
  const asked = viewIn((await searchParams).view);
  const pool = await requirePool((await params).pool, views[asked]);
  const { shortId } = pool;
  const shown = asked === 'game' && !playsBracket(pool) ? 'overall' : asked;
  const byRound = shown === 'round';
  const [{ members, latestRound }, rules, rounds] = await Promise.all([
    standingsOf(pool.id),
    rulesOf(pool.id),
    byRound ? roundsOf(pool.id) : [],
  ]);
  const nameOf = await roundNames();
  const nav = await getTranslations('nav');
  const t = await getTranslations('standings');
  const nameOfView = () =>
    byRound && latestRound !== null
      ? nameOf(latestRound)
      : shown === 'game'
        ? t('byGame')
        : undefined;
  return (
    <>
      {await poolHeader(pool, nav('standings'), nameOfView())}
      {latestRound === null ? (
        <EmptyState
          icon={<Icon name="trophy" />}
          title={t('emptyTitle')}
          description={t('emptyText')}
        />
      ) : (
        <>
          <SegmentedControl label={t('view')}>
            <Segment
              current={shown === 'overall'}
              render={<Link href={poolPath(shortId, views.overall)} />}
            >
              {t('overall')}
            </Segment>
            <Segment current={byRound} render={<Link href={poolPath(shortId, views.round)} />}>
              {t('thisRound')}
            </Segment>
            {playsBracket(pool) ? (
              <Segment
                current={shown === 'game'}
                render={<Link href={poolPath(shortId, views.game)} />}
              >
                {t('byGame')}
              </Segment>
            ) : null}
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
              byGame={shown === 'game'}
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
