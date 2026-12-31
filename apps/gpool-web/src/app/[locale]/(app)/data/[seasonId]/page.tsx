import {
  Card,
  LinkButton,
  List,
  ListRow,
  PageHeader,
  PageSection,
  Pill,
  Tile,
  Tiles,
} from '@zigordev/ui';
import { getLocale, getTranslations } from 'next-intl/server';
import { requireKeeper } from '../../../../../lib/keeper.ts';
import { Link } from '../../../../../lib/link.ts';
import { roundNames } from '../../../../../lib/round-names.ts';
import {
  groupsOf,
  matchPath,
  otherNameOf,
  roundPath,
  roundsOf,
  type Team,
  teamPath,
  titleOf,
} from '../../../../../lib/seasons.ts';
import { seasonOf } from '../../../../../lib/seasons-api.ts';
import page from '../../layout.module.css';
import { LivePage } from '../../live-page.client.tsx';
import { BracketCheck } from '../bracket-check.tsx';
import styles from '../data.module.css';
import { MatchList } from '../match-list.tsx';
import { trail } from '../trail.tsx';

export const dynamic = 'force-dynamic';

const shownWithoutResult = 8;

interface SeasonPageProps {
  readonly params: Promise<{ readonly seasonId: string }>;
}

export default async function SeasonPage({ params }: SeasonPageProps) {
  const { seasonId } = await params;
  await requireKeeper(`/data/${encodeURIComponent(seasonId)}`);
  const season = await seasonOf(seasonId);
  const t = await getTranslations('season');
  const roundTexts = await getTranslations('rounds');
  const nameOf = await roundNames();
  const locale = await getLocale();
  const title = titleOf(season, locale);
  const address = `/data/${season.id}`;
  const rounds = roundsOf(season);
  const knownMatches = rounds.reduce((sum, round) => sum + round.knownMatches, 0);
  const waiting = season.matchesWithoutResult;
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

  const teamsPart = (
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
  );

  const roundsPart = (
    <>
      <PageSection
        title={t('rounds')}
        end={
          season.knownTeams === 0 ? null : (
            <LinkButton render={<Link href={`${address}/matches/new`} />} size="sm">
              {knownMatches < season.matchCount ? t('addMatches') : t('updateMatches')}
            </LinkButton>
          )
        }
      >
        <Card>
          <List>
            {rounds.map((round) => (
              <ListRow
                key={round.id}
                render={<Link href={roundPath(season.id, round.id)} />}
                title={nameOf(round)}
                detail={roundTexts('known', { known: round.knownMatches, all: round.matchCount })}
                end={
                  round.missingResults === 0 ? null : (
                    <Pill tone="warning">
                      {roundTexts('missingResults', { count: round.missingResults })}
                    </Pill>
                  )
                }
              />
            ))}
          </List>
        </Card>
      </PageSection>
      <BracketCheck season={season} nameOf={nameOf} />
    </>
  );

  return (
    <>
      <LivePage />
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
        <Tile
          label={t('matches')}
          value={t('known', { known: knownMatches, all: season.matchCount })}
        />
      </Tiles>
      {waiting.length === 0 ? null : (
        <PageSection title={t('waiting')}>
          <Card>
            <MatchList
              matches={waiting.slice(0, shownWithoutResult)}
              hrefOf={(match) => matchPath(season.id, match.id)}
            />
          </Card>
          {waiting.length > shownWithoutResult ? (
            <p>{t('moreWaiting', { count: waiting.length - shownWithoutResult })}</p>
          ) : null}
        </PageSection>
      )}
      {season.knownTeams < season.teamCount ? teamsPart : roundsPart}
      {season.knownTeams < season.teamCount ? roundsPart : teamsPart}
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
