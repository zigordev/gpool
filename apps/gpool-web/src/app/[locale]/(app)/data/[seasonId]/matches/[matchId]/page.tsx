import { Alert, LinkButton, PageHeader } from '@zigordev/ui';
import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { requireKeeper } from '../../../../../../../lib/keeper.ts';
import { kickOffWithYear } from '../../../../../../../lib/kick-offs.ts';
import { Link } from '../../../../../../../lib/link.ts';
import { roundNames } from '../../../../../../../lib/round-names.ts';
import { groupsOf, matchPath } from '../../../../../../../lib/seasons.ts';
import { matchOf, playersOf } from '../../../../../../../lib/seasons-api.ts';
import { LivePage } from '../../../../live-page.client.tsx';
import { matchTitle } from '../../../../match-title.ts';
import { trail } from '../../../trail.tsx';
import { EnterResult, RemoveResult } from './enter-result.client.tsx';

export const dynamic = 'force-dynamic';

interface MatchPageProps {
  readonly params: Promise<{ readonly seasonId: string; readonly matchId: string }>;
}

export default async function MatchPage({ params }: MatchPageProps) {
  const { seasonId, matchId } = await params;
  await requireKeeper(matchPath(encodeURIComponent(seasonId), encodeURIComponent(matchId)));
  const { season, match } = await matchOf(seasonId, matchId);
  const t = await getTranslations('match');
  const texts = await getTranslations('season');
  const nameOf = await roundNames();
  const format = await getFormatter();
  const locale = await getLocale();
  const { homeTeam, awayTeam, round, stage, number, result } = match;
  const title = await matchTitle(match);
  const kickOff = new Date(match.kickOff);
  const group = groupsOf(season).find(({ id }) => id === homeTeam?.groupId)?.name;
  const place = [
    ...(stage === 'table' && group ? [texts('group', { name: group })] : []),
    nameOf(round),
    ...(number === null ? [] : [t('number', { number })]),
    format.dateTime(kickOff, kickOffWithYear),
  ].join(' · ');
  const address = { seasonId: season.id, roundId: round.id, matchId: match.id };

  async function form() {
    if (homeTeam === null || awayTeam === null) {
      return <Alert tone="info">{t('teamsFirst')}</Alert>;
    }
    if (kickOff.getTime() > Date.now()) {
      return <Alert tone="info">{t('notStarted')}</Alert>;
    }
    const [homePlayers, awayPlayers] = await Promise.all([
      playersOf(homeTeam.id),
      playersOf(awayTeam.id),
    ]);
    return (
      <>
        <EnterResult
          key={JSON.stringify(result)}
          {...address}
          stage={stage}
          result={result}
          home={{ name: homeTeam.names[locale], players: homePlayers }}
          away={{ name: awayTeam.names[locale], players: awayPlayers }}
        />
        {result === null ? null : <RemoveResult {...address} title={title} />}
      </>
    );
  }

  return (
    <>
      <LivePage />
      <PageHeader
        breadcrumbs={await trail({ season, round, current: title })}
        title={title}
        description={place}
        end={
          <LinkButton
            render={<Link href={`${matchPath(season.id, match.id)}/edit`} />}
            variant="outline"
            tone="neutral"
            size="sm"
          >
            {t('edit')}
          </LinkButton>
        }
      />
      {await form()}
    </>
  );
}
