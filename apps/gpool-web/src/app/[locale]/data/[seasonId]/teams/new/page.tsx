import { PageHeader } from '@zigordev/ui';
import { getLocale, getTranslations } from 'next-intl/server';
import { requireKeeper } from '../../../../../../lib/keeper.ts';
import { groupsOf, titleOf } from '../../../../../../lib/seasons.ts';
import { seasonOf } from '../../../../../../lib/seasons-api.ts';
import { trail } from '../../../trail.tsx';
import { AddTeams } from './add-teams.client.tsx';

export const dynamic = 'force-dynamic';

interface AddTeamsPageProps {
  readonly params: Promise<{ readonly seasonId: string }>;
}

export default async function AddTeamsPage({ params }: AddTeamsPageProps) {
  const { seasonId } = await params;
  await requireKeeper(`/data/${encodeURIComponent(seasonId)}/teams/new`);
  const season = await seasonOf(seasonId);
  const t = await getTranslations('teamList');
  return (
    <>
      <PageHeader
        breadcrumbs={
          await trail({
            links: [{ href: `/data/${season.id}`, label: titleOf(season, await getLocale()) }],
            current: t('title'),
          })
        }
        title={t('title')}
      />
      <AddTeams seasonId={season.id} groups={groupsOf(season)} />
    </>
  );
}
