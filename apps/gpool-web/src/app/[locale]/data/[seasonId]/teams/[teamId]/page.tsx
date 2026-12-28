import { PageHeader } from '@zigordev/ui';
import { notFound } from 'next/navigation';
import { getLocale } from 'next-intl/server';
import { requireKeeper } from '../../../../../../lib/keeper.ts';
import { groupsOf, titleOf } from '../../../../../../lib/seasons.ts';
import { seasonOf } from '../../../../../../lib/seasons-api.ts';
import { trail } from '../../../trail.tsx';
import { EditTeam, RemoveTeam } from './edit-team.client.tsx';

export const dynamic = 'force-dynamic';

interface TeamPageProps {
  readonly params: Promise<{ readonly seasonId: string; readonly teamId: string }>;
}

export default async function TeamPage({ params }: TeamPageProps) {
  const { seasonId, teamId } = await params;
  await requireKeeper(`/data/${encodeURIComponent(seasonId)}/teams/${encodeURIComponent(teamId)}`);
  const season = await seasonOf(seasonId);
  const team = season.teams.find(({ id }) => id === teamId);
  if (team === undefined) {
    notFound();
  }
  const locale = await getLocale();
  const name = team.names[locale];
  return (
    <>
      <PageHeader
        breadcrumbs={
          await trail({
            links: [{ href: `/data/${season.id}`, label: titleOf(season, locale) }],
            current: name,
          })
        }
        title={name}
      />
      <EditTeam seasonId={season.id} team={team} groups={groupsOf(season)} />
      <RemoveTeam seasonId={season.id} teamId={team.id} name={name} />
    </>
  );
}
