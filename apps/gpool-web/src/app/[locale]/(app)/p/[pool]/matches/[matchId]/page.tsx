import { PageHeader, PageSection } from '@zigordev/ui';
import { getLocale, getTranslations } from 'next-intl/server';
import { redirect } from '../../../../../../../i18n/navigation.ts';
import { titleOfMatch } from '../../../../../../../lib/match-titles.ts';
import { momentNames } from '../../../../../../../lib/moment-names.ts';
import { nextTurnIn } from '../../../../../../../lib/pool-matches.ts';
import { type PoolMatch, poolHome } from '../../../../../../../lib/pools.ts';
import { matchOf, requirePool, roundsOf, rulesOf } from '../../../../../../../lib/pools-api.ts';
import {
  matchesPage,
  pathTo,
  picksPage,
  type RoundsPage,
  standingPage,
} from '../../../../../../../lib/round-choice.ts';
import { roundNames } from '../../../../../../../lib/round-names.ts';
import { crumbs } from '../../../../crumbs.tsx';
import page from '../../../../layout.module.css';
import { LockWatch } from '../../lock-watch.client.tsx';
import { PoolTitle } from '../../pool-title.tsx';
import { RulesCard } from '../../rules-card.tsx';
import { EveryonesPicks } from '../everyones-picks.tsx';
import { OwnPick } from '../own-pick.tsx';
import { MatchMoment, MatchTitle } from '../pool-match.tsx';

export const dynamic = 'force-dynamic';

interface MatchPageProps {
  readonly params: Promise<{ readonly pool: string; readonly matchId: string }>;
}

async function titleFor(match: PoolMatch): Promise<string> {
  const t = await getTranslations('match');
  return titleOfMatch(match, await getLocale(), { one: t('open'), both: t('bothOpen') });
}

export default async function MatchPage({ params }: MatchPageProps) {
  const { pool: address, matchId } = await params;
  const pool = await requirePool(address, `/matches/${encodeURIComponent(matchId)}`);
  const { shortId } = pool;
  const [found, rounds, rules] = await Promise.all([
    matchOf(pool.id, matchId),
    roundsOf(pool.id),
    rulesOf(pool.id),
  ]);
  const match = found ?? redirect({ href: poolHome(shortId), locale: await getLocale() });
  const { asOf } = match;
  const momentName = await momentNames(asOf);
  const start = momentName(match.kickOff);
  const lock = momentName(match.locksAt);
  const roundOn = (place: RoundsPage) => pathTo(place, { shortId, rounds }, match.round);
  const title = await titleFor(match);
  const nameOf = await roundNames();
  const nav = await getTranslations('nav');
  const t = await getTranslations('matches');
  return (
    <>
      <PoolTitle pool={pool} names={[title, nameOf(match.round)]} />
      <LockWatch asOf={asOf} next={nextTurnIn([match], asOf)} />
      <PageHeader
        breadcrumbs={
          await crumbs(
            [
              { href: poolHome(shortId), label: nav('matches') },
              { href: roundOn(matchesPage), label: nameOf(match.round) },
            ],
            title
          )
        }
        title={<MatchTitle match={match} />}
        description={
          <MatchMoment match={match} moment={`${start.title}, ${start.time}`} asOf={asOf} />
        }
      />
      <div className={page.columns}>
        <div className={page.column}>
          <PageSection title={t('yours')} variant="label">
            <OwnPick match={match} lock={lock} picksPath={roundOn(picksPage)} />
          </PageSection>
          <RulesCard shortId={shortId} rules={rules} />
        </div>
        <div className={page.column}>
          <PageSection title={t('everyone')} variant="label">
            <EveryonesPicks match={match} lock={lock} pathOf={(id) => roundOn(standingPage(id))} />
          </PageSection>
        </div>
      </div>
    </>
  );
}
