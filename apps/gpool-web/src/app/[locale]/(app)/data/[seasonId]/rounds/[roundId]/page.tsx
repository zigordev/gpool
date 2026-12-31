import { Card, EmptyState, Icon, LinkButton, PageHeader, Pill } from '@zigordev/ui';
import { getTranslations } from 'next-intl/server';
import { requireKeeper } from '../../../../../../../lib/keeper.ts';
import { Link } from '../../../../../../../lib/link.ts';
import { roundNames } from '../../../../../../../lib/round-names.ts';
import { matchPath, roundPath } from '../../../../../../../lib/seasons.ts';
import { roundOf } from '../../../../../../../lib/seasons-api.ts';
import { LivePage } from '../../../../live-page.client.tsx';
import { MatchList } from '../../../match-list.tsx';
import { trail } from '../../../trail.tsx';

export const dynamic = 'force-dynamic';

interface RoundPageProps {
  readonly params: Promise<{ readonly seasonId: string; readonly roundId: string }>;
}

export default async function RoundPage({ params }: RoundPageProps) {
  const { seasonId, roundId } = await params;
  await requireKeeper(roundPath(encodeURIComponent(seasonId), encodeURIComponent(roundId)));
  const { season, round } = await roundOf(seasonId, roundId);
  const t = await getTranslations('rounds');
  const texts = await getTranslations('season');
  const nameOf = await roundNames();
  const title = nameOf(round);
  const known = round.matches.length;

  return (
    <>
      <LivePage />
      <PageHeader
        breadcrumbs={await trail({ season, current: title })}
        title={title}
        description={t('known', { known, all: round.matchCount })}
        end={
          known < round.matchCount && season.knownTeams > 0 ? (
            <LinkButton render={<Link href={`/data/${season.id}/matches/new`} />} size="sm">
              {texts('addMatches')}
            </LinkButton>
          ) : null
        }
      />
      {known === 0 ? (
        <EmptyState
          icon={<Icon name="calendar-days" />}
          title={t('emptyTitle')}
          description={t('emptyText')}
        />
      ) : (
        <Card>
          <MatchList
            matches={round.matches}
            hrefOf={(match) => matchPath(season.id, match.id)}
            endOf={(match) =>
              match.resultMissing ? <Pill tone="warning">{t('noResult')}</Pill> : null
            }
          />
        </Card>
      )}
    </>
  );
}
