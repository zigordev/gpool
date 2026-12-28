import { PageHeader } from '@zigordev/ui';
import { getLocale, getTranslations } from 'next-intl/server';
import { requireKeeper } from '../../../../lib/keeper.ts';
import { type SeasonDetail, sizeOf, titleOf } from '../../../../lib/seasons.ts';
import { seasonOf } from '../../../../lib/seasons-api.ts';
import { NewSeason, type Start } from '../new-season.client.tsx';
import { trail } from '../trail.tsx';

export const dynamic = 'force-dynamic';

interface NewSeasonPageProps {
  readonly searchParams: Promise<{ readonly from?: string | string[] }>;
}

function startOf({ competition, teamCount, stages }: SeasonDetail): Start {
  return {
    competition,
    size: sizeOf(teamCount),
    thirdPlace: stages.some((stage) => stage.rounds.some((round) => round.kind === 'third_place')),
  };
}

export default async function NewSeasonPage({ searchParams }: NewSeasonPageProps) {
  const [from] = [(await searchParams).from].flat();
  const query = from === undefined ? '' : `?from=${encodeURIComponent(from)}`;
  await requireKeeper(`/data/new${query}`);
  const t = await getTranslations('seasonForm');
  const locale = await getLocale();
  const season = from === undefined ? undefined : await seasonOf(from);
  const title =
    season === undefined
      ? t('newTitle')
      : t('nextTitle', { competition: season.competition.names[locale] });
  return (
    <>
      <PageHeader
        breadcrumbs={
          await trail({
            links:
              season === undefined
                ? []
                : [{ href: `/data/${season.id}`, label: titleOf(season, locale) }],
            current: title,
          })
        }
        title={title}
      />
      <NewSeason start={season === undefined ? undefined : startOf(season)} />
    </>
  );
}
