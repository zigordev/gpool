import { PageHeader } from '@zigordev/ui';
import { getTranslations } from 'next-intl/server';
import { requireKeeper } from '../../../../../../../lib/keeper.ts';
import { roundNames } from '../../../../../../../lib/round-names.ts';
import { roundsOf } from '../../../../../../../lib/seasons.ts';
import { seasonOf } from '../../../../../../../lib/seasons-api.ts';
import { trail } from '../../../trail.tsx';
import { AddMatches } from './add-matches.client.tsx';

export const dynamic = 'force-dynamic';

interface AddMatchesPageProps {
  readonly params: Promise<{ readonly seasonId: string }>;
}

export default async function AddMatchesPage({ params }: AddMatchesPageProps) {
  const { seasonId } = await params;
  await requireKeeper(`/data/${encodeURIComponent(seasonId)}/matches/new`);
  const season = await seasonOf(seasonId);
  const t = await getTranslations('matchList');
  const nameOf = await roundNames();
  return (
    <>
      <PageHeader breadcrumbs={await trail({ season, current: t('title') })} title={t('title')} />
      <AddMatches
        seasonId={season.id}
        teams={season.teams}
        rounds={roundsOf(season).map((round) => ({ id: round.id, name: nameOf(round) }))}
      />
    </>
  );
}
