import { PageHeader } from '@zigordev/ui';
import { notFound } from 'next/navigation';
import { getLocale } from 'next-intl/server';
import { requireKeeper } from '../../../../../../../../../lib/keeper.ts';
import { teamPath } from '../../../../../../../../../lib/seasons.ts';
import { teamOf } from '../../../../../../../../../lib/seasons-api.ts';
import { trail } from '../../../../../trail.tsx';
import { EditPlayer, RemovePlayer } from './edit-player.client.tsx';

export const dynamic = 'force-dynamic';

interface PlayerPageProps {
  readonly params: Promise<{
    readonly seasonId: string;
    readonly teamId: string;
    readonly playerId: string;
  }>;
}

export default async function PlayerPage({ params }: PlayerPageProps) {
  const { seasonId, teamId, playerId } = await params;
  const address = teamPath(encodeURIComponent(seasonId), encodeURIComponent(teamId));
  await requireKeeper(`${address}/players/${encodeURIComponent(playerId)}`);
  const { season, team } = await teamOf(seasonId, teamId);
  const player = team.players.find(({ id }) => id === playerId);
  if (player === undefined) {
    notFound();
  }
  const place = { seasonId: season.id, teamId: team.id };
  return (
    <>
      <PageHeader
        breadcrumbs={await trail({ season, team, current: player.name })}
        title={player.name}
      />
      <EditPlayer {...place} player={player} />
      <RemovePlayer {...place} player={player} teamName={team.names[await getLocale()]} />
    </>
  );
}
