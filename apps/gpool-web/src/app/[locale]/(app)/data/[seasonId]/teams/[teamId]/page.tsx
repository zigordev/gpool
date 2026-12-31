import { EmptyState, Icon, LinkButton, PageHeader, PageSection, Tile, Tiles } from '@zigordev/ui';
import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { requireKeeper } from '../../../../../../../lib/keeper.ts';
import { Link } from '../../../../../../../lib/link.ts';
import { groupsOf, otherNameOf, teamPath } from '../../../../../../../lib/seasons.ts';
import { teamOf } from '../../../../../../../lib/seasons-api.ts';
import { LivePage } from '../../../../live-page.client.tsx';
import { Squad } from '../../../squad.tsx';
import { trail } from '../../../trail.tsx';

export const dynamic = 'force-dynamic';

interface TeamPageProps {
  readonly params: Promise<{ readonly seasonId: string; readonly teamId: string }>;
}

export default async function TeamPage({ params }: TeamPageProps) {
  const { seasonId, teamId } = await params;
  await requireKeeper(teamPath(encodeURIComponent(seasonId), encodeURIComponent(teamId)));
  const { season, team } = await teamOf(seasonId, teamId);
  const t = await getTranslations('squad');
  const format = await getFormatter();
  const locale = await getLocale();
  const name = team.names[locale];
  const address = teamPath(season.id, team.id);
  const group = groupsOf(season).find(({ id }) => id === team.groupId)?.name;

  return (
    <>
      <LivePage />
      <PageHeader
        breadcrumbs={await trail({ season, current: name })}
        title={name}
        description={otherNameOf(team.names, locale)}
        end={
          <LinkButton
            render={<Link href={`${address}/edit`} />}
            variant="outline"
            tone="neutral"
            size="sm"
          >
            {t('edit')}
          </LinkButton>
        }
      />
      <Tiles layout="row">
        <Tile label={t('players')} value={format.number(team.players.length)} />
        {group ? <Tile label={t('group')} value={group} /> : null}
      </Tiles>
      <PageSection
        title={t('players')}
        end={
          <LinkButton render={<Link href={`${address}/players/new`} />} size="sm">
            {t('add')}
          </LinkButton>
        }
      >
        {team.players.length === 0 ? (
          <EmptyState
            icon={<Icon name="users" />}
            title={t('emptyTitle')}
            description={t('emptyText')}
          />
        ) : (
          <Squad players={team.players} hrefOf={(player) => `${address}/players/${player.id}`} />
        )}
      </PageSection>
    </>
  );
}
