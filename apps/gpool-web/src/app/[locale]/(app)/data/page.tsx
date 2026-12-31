import {
  Alert,
  Card,
  EmptyState,
  Icon,
  LinkButton,
  List,
  ListRow,
  PageHeader,
  Pill,
} from '@zigordev/ui';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { requireKeeper } from '../../../../lib/keeper.ts';
import { Link } from '../../../../lib/link.ts';
import { titleOf } from '../../../../lib/seasons.ts';
import { seasonsPage } from '../../../../lib/seasons-api.ts';
import { pageMetadata } from '../../page-metadata.ts';
import styles from '../layout.module.css';
import { LivePage } from '../live-page.client.tsx';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('data');
  return pageMetadata(t('title'));
}

interface CompetitionDataProps {
  readonly searchParams: Promise<{ readonly cursor?: string | string[] }>;
}

export default async function CompetitionData({ searchParams }: CompetitionDataProps) {
  await requireKeeper('/data');
  const { cursor } = await searchParams;
  const t = await getTranslations('data');
  const rounds = await getTranslations('rounds');
  const locale = await getLocale();
  const page = await seasonsPage([cursor].flat()[0]);
  return (
    <>
      <LivePage />
      <PageHeader
        title={t('title')}
        description={t('what')}
        end={<LinkButton render={<Link href="/data/new" />}>{t('add')}</LinkButton>}
      />
      {page === undefined ? (
        <Alert tone="danger">{t('loadFailed')}</Alert>
      ) : page.items.length === 0 ? (
        <EmptyState
          icon={<Icon name="trophy" />}
          title={t('emptyTitle')}
          description={t('emptyText')}
        />
      ) : (
        <Card>
          <List>
            {page.items.map((season) => (
              <ListRow
                key={season.id}
                render={<Link href={`/data/${season.id}`} />}
                title={titleOf(season, locale)}
                detail={t('size', { teams: season.teamCount, matches: season.matchCount })}
                end={
                  season.missingResults > 0 ? (
                    <Pill tone="warning">
                      {rounds('missingResults', { count: season.missingResults })}
                    </Pill>
                  ) : season.knownTeams < season.teamCount ? (
                    <Pill tone="warning">
                      {t('known', { known: season.knownTeams, all: season.teamCount })}
                    </Pill>
                  ) : (
                    <Pill tone="success">{t('complete')}</Pill>
                  )
                }
              />
            ))}
          </List>
        </Card>
      )}
      {page?.nextCursor === undefined ? null : (
        <div className={styles.actions}>
          <LinkButton
            render={<Link href={`/data?cursor=${encodeURIComponent(page.nextCursor)}`} />}
            variant="outline"
            tone="neutral"
          >
            {t('more')}
          </LinkButton>
        </div>
      )}
    </>
  );
}
