import { PageHeader } from '@zigordev/ui';
import { getTranslations } from 'next-intl/server';
import { requireKeeper } from '../../../../../../../../../lib/keeper.ts';
import { teamPath } from '../../../../../../../../../lib/seasons.ts';
import { teamOf } from '../../../../../../../../../lib/seasons-api.ts';
import { trail } from '../../../../../trail.tsx';
import { AddPlayers } from './add-players.client.tsx';

export const dynamic = 'force-dynamic';

interface AddPlayersPageProps {
  readonly params: Promise<{ readonly seasonId: string; readonly teamId: string }>;
}

export default async function AddPlayersPage({ params }: AddPlayersPageProps) {
  const { seasonId, teamId } = await params;
  const address = teamPath(encodeURIComponent(seasonId), encodeURIComponent(teamId));
  await requireKeeper(`${address}/players/new`);
  const { season, team } = await teamOf(seasonId, teamId);
  const t = await getTranslations('playerList');
  return (
    <>
      <PageHeader
        breadcrumbs={await trail({ season, team, current: t('title') })}
        title={t('title')}
      />
      <AddPlayers seasonId={season.id} teamId={team.id} />
    </>
  );
}
