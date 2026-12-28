import { PageHeader } from '@zigordev/ui';
import { getLocale, getTranslations } from 'next-intl/server';
import { requireKeeper } from '../../../../../lib/keeper.ts';
import { titleOf } from '../../../../../lib/seasons.ts';
import { seasonOf } from '../../../../../lib/seasons-api.ts';
import { trail } from '../../trail.tsx';
import { DeleteSeason, EditSeason } from './edit-season.client.tsx';

export const dynamic = 'force-dynamic';

interface EditSeasonPageProps {
  readonly params: Promise<{ readonly seasonId: string }>;
}

export default async function EditSeasonPage({ params }: EditSeasonPageProps) {
  const { seasonId } = await params;
  await requireKeeper(`/data/${encodeURIComponent(seasonId)}/edit`);
  const season = await seasonOf(seasonId);
  const t = await getTranslations('seasonForm');
  const title = titleOf(season, await getLocale());
  return (
    <>
      <PageHeader
        breadcrumbs={
          await trail({
            links: [{ href: `/data/${season.id}`, label: title }],
            current: t('editTitle'),
          })
        }
        title={title}
      />
      <EditSeason id={season.id} name={season.name} names={season.competition.names} />
      <DeleteSeason id={season.id} title={title} />
    </>
  );
}
