import { PageHeader } from '@zigordev/ui';
import { getLocale, getTranslations } from 'next-intl/server';
import { requireKeeper } from '../../../../../../../../lib/keeper.ts';
import { groupsOf, teamPath } from '../../../../../../../../lib/seasons.ts';
import { teamOf } from '../../../../../../../../lib/seasons-api.ts';
import { trail } from '../../../../trail.tsx';
import { EditTeam, RemoveTeam } from './edit-team.client.tsx';

export const dynamic = 'force-dynamic';

interface EditTeamPageProps {
  readonly params: Promise<{ readonly seasonId: string; readonly teamId: string }>;
}

export default async function EditTeamPage({ params }: EditTeamPageProps) {
  const { seasonId, teamId } = await params;
  const address = teamPath(encodeURIComponent(seasonId), encodeURIComponent(teamId));
  await requireKeeper(`${address}/edit`);
  const { season, team } = await teamOf(seasonId, teamId);
  const t = await getTranslations('team');
  const name = team.names[await getLocale()];
  return (
    <>
      <PageHeader
        breadcrumbs={await trail({ season, team, current: t('editTitle') })}
        title={name}
      />
      <EditTeam seasonId={season.id} team={team} groups={groupsOf(season)} />
      <RemoveTeam seasonId={season.id} teamId={team.id} name={name} />
    </>
  );
}
