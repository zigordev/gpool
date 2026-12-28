import {
  Card,
  DescriptionItem,
  DescriptionList,
  LinkButton,
  List,
  ListRow,
  PageHeader,
  PageSection,
  Tile,
  Tiles,
} from '@zigordev/ui';
import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { requireKeeper } from '../../../../lib/keeper.ts';
import { Link } from '../../../../lib/link.ts';
import { roundNames } from '../../../../lib/round-names.ts';
import { groupsOf, otherNameOf, type Team, teamPath, titleOf } from '../../../../lib/seasons.ts';
import { seasonOf } from '../../../../lib/seasons-api.ts';
import page from '../../layout.module.css';
import styles from '../data.module.css';
import { LiveSeasons } from '../live-seasons.client.tsx';
import { trail } from '../trail.tsx';

export const dynamic = 'force-dynamic';

interface SeasonPageProps {
  readonly params: Promise<{ readonly seasonId: string }>;
}

export default async function SeasonPage({ params }: SeasonPageProps) {
  const { seasonId } = await params;
  await requireKeeper(`/data/${encodeURIComponent(seasonId)}`);
  const season = await seasonOf(seasonId);
  const t = await getTranslations('season');
  const rounds = await getTranslations('rounds');
  const nameOf = await roundNames();
  const format = await getFormatter();
  const locale = await getLocale();
  const title = titleOf(season, locale);
  const address = `/data/${season.id}`;
  const withoutGroup = season.teams.filter((team) => team.groupId === null);

  function rowsOf(teams: readonly Team[]) {
    return (
      <List>
        {teams.map((team) => (
          <ListRow
            key={team.id}
            render={<Link href={teamPath(season.id, team.id)} />}
            title={team.names[locale]}
            detail={otherNameOf(team.names, locale)}
            end={
              team.playerCount === 0
                ? t('noPlayers')
                : t('playerCount', { count: team.playerCount })
            }
          />
        ))}
      </List>
    );
  }

  return (
    <>
      <LiveSeasons />
      <PageHeader
        breadcrumbs={await trail({ current: title })}
        title={title}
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
        <Tile
          label={t('teams')}
          value={t('known', { known: season.knownTeams, all: season.teamCount })}
        />
        <Tile label={t('matches')} value={format.number(season.matchCount)} />
      </Tiles>
      <PageSection
        title={t('teams')}
        end={
          season.knownTeams < season.teamCount ? (
            <LinkButton render={<Link href={`${address}/teams/new`} />} size="sm">
              {t('addTeams')}
            </LinkButton>
          ) : null
        }
      >
        <div className={styles.groups}>
          {groupsOf(season).map((group) => {
            const teams = season.teams.filter((team) => team.groupId === group.id);
            return (
              <Card
                key={group.id}
                title={group.name === null ? null : <h3>{t('group', { name: group.name })}</h3>}
                end={t('known', { known: teams.length, all: group.teamCount })}
              >
                {teams.length === 0 ? <p>{t('noTeams')}</p> : rowsOf(teams)}
              </Card>
            );
          })}
          {withoutGroup.length === 0 ? null : (
            <Card title={<h3>{t('withoutGroup')}</h3>}>{rowsOf(withoutGroup)}</Card>
          )}
        </div>
      </PageSection>
      <PageSection title={t('rounds')}>
        <Card>
          <DescriptionList>
            {season.stages.flatMap((stage) =>
              stage.rounds.map((round) => (
                <DescriptionItem
                  key={round.id}
                  label={nameOf(round)}
                  value={rounds('matches', { count: round.matchCount })}
                />
              ))
            )}
          </DescriptionList>
        </Card>
      </PageSection>
      <div className={page.actions}>
        <LinkButton
          render={<Link href={`/data/new?from=${season.id}`} />}
          variant="outline"
          tone="neutral"
        >
          {t('another')}
        </LinkButton>
      </div>
    </>
  );
}
