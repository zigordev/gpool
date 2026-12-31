import { Alert, PageHeader } from '@zigordev/ui';
import { getLocale, getTranslations } from 'next-intl/server';
import { requireKeeper } from '../../../../../../../../lib/keeper.ts';
import { matchPath } from '../../../../../../../../lib/seasons.ts';
import { matchOf } from '../../../../../../../../lib/seasons-api.ts';
import { matchTitle } from '../../../../../match-title.ts';
import { trail } from '../../../../trail.tsx';
import { EditMatch, RemoveMatch } from './edit-match.client.tsx';

export const dynamic = 'force-dynamic';

interface EditMatchPageProps {
  readonly params: Promise<{ readonly seasonId: string; readonly matchId: string }>;
}

export default async function EditMatchPage({ params }: EditMatchPageProps) {
  const { seasonId, matchId } = await params;
  const address = matchPath(encodeURIComponent(seasonId), encodeURIComponent(matchId));
  await requireKeeper(`${address}/edit`);
  const { season, match } = await matchOf(seasonId, matchId);
  const t = await getTranslations('matchForm');
  const locale = await getLocale();
  const title = await matchTitle(match);
  const teams = season.teams
    .map((team) => ({ id: team.id, name: team.names[locale] }))
    .toSorted((one, other) => one.name.localeCompare(other.name, locale));
  return (
    <>
      <PageHeader
        breadcrumbs={
          await trail({
            season,
            round: match.round,
            match: { id: match.id, title },
            current: t('title'),
          })
        }
        title={title}
      />
      {match.result === null ? (
        <>
          <EditMatch seasonId={season.id} match={match} teams={teams} />
          <RemoveMatch
            seasonId={season.id}
            roundId={match.round.id}
            matchId={match.id}
            title={title}
            pickCount={match.pickCount + match.winnerPickCount}
          />
        </>
      ) : (
        <>
          <Alert tone="info">{t('hasResult')}</Alert>
          {match.stage === 'knockout' ? (
            <EditMatch seasonId={season.id} match={match} teams={teams} />
          ) : null}
        </>
      )}
    </>
  );
}
