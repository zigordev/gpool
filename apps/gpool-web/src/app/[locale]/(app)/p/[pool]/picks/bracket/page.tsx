import { EmptyState, Icon, PageHeader } from '@zigordev/ui';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { isReady } from '../../../../../../../lib/brackets.ts';
import { nextLockIn } from '../../../../../../../lib/pool-matches.ts';
import { playsBracket, poolPath } from '../../../../../../../lib/pools.ts';
import { bracketPicksOf, requirePool } from '../../../../../../../lib/pools-api.ts';
import { bracketPage, pathAt, placeIn } from '../../../../../../../lib/round-choice.ts';
import { roundNames } from '../../../../../../../lib/round-names.ts';
import { titleOf } from '../../../../../../../lib/seasons.ts';
import { crumbs } from '../../../../crumbs.tsx';
import { LockWatch } from '../../lock-watch.client.tsx';
import { PoolTitle } from '../../pool-title.tsx';
import { Bracket } from './bracket.client.tsx';
import { bracketLockLine } from './lock-line.ts';

export const dynamic = 'force-dynamic';

interface BracketPageProps {
  readonly params: Promise<{ readonly pool: string }>;
  readonly searchParams: Promise<{ readonly round?: string | string[] }>;
}

export default async function BracketPage({ params, searchParams }: BracketPageProps) {
  const place = placeIn((await searchParams).round);
  const pool = await requirePool((await params).pool, pathAt(bracketPage, place));
  if (!playsBracket(pool)) {
    notFound();
  }
  const bracket = await bracketPicksOf(pool.id);
  const nameOf = await roundNames();
  const nav = await getTranslations('nav');
  const t = await getTranslations('bracket');
  const { shortId } = pool;
  return (
    <>
      <PoolTitle pool={pool} names={[t('title')]} />
      <PageHeader
        breadcrumbs={
          await crumbs([{ href: poolPath(shortId, '/picks'), label: nav('picks') }], t('title'))
        }
        title={t('title')}
        description={`${pool.name} · ${titleOf(pool.season, await getLocale())}`}
      />
      {isReady(bracket) ? (
        <>
          <LockWatch asOf={bracket.asOf} next={nextLockIn([bracket])} />
          <Bracket
            shortId={shortId}
            bracket={bracket}
            roundNames={Object.fromEntries(
              bracket.tree.rounds.map((round) => [round.id, nameOf(round)])
            )}
            locks={await bracketLockLine(pool, bracket)}
          />
        </>
      ) : (
        <EmptyState
          icon={<Icon name="trophy" />}
          title={t('emptyTitle')}
          description={t('emptyText')}
        />
      )}
    </>
  );
}
