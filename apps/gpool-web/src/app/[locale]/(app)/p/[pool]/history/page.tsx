import { Card, LinkButton, PageHeader } from '@zigordev/ui';
import { getTranslations } from 'next-intl/server';
import { Link } from '../../../../../../lib/link.ts';
import { poolPath } from '../../../../../../lib/pools.ts';
import { changesOf, requirePool } from '../../../../../../lib/pools-api.ts';
import { crumbs } from '../../../crumbs.tsx';
import page from '../../../layout.module.css';
import { ChangeList } from '../change-list.tsx';
import { PoolTitle } from '../pool-title.tsx';

export const dynamic = 'force-dynamic';

const shown = 50;

interface HistoryProps {
  readonly params: Promise<{ readonly pool: string }>;
  readonly searchParams: Promise<{ readonly cursor?: string | string[] }>;
}

export default async function History({ params, searchParams }: HistoryProps) {
  const pool = await requirePool((await params).pool, '/history');
  const [cursor] = [(await searchParams).cursor].flat();
  const changes = await changesOf(pool.id, {
    limit: shown,
    ...(cursor === undefined ? {} : { cursor }),
  });
  const nav = await getTranslations('nav');
  const t = await getTranslations('history');
  const address = poolPath(pool.shortId, '/history');
  return (
    <>
      <PoolTitle pool={pool} names={[t('title')]} />
      <PageHeader
        breadcrumbs={
          await crumbs([{ href: poolPath(pool.shortId), label: nav('pool') }], t('title'))
        }
        title={t('title')}
        description={t('what')}
      />
      <Card>
        <ChangeList changes={changes.items} />
      </Card>
      {changes.nextCursor === undefined ? null : (
        <div className={page.actions}>
          <LinkButton
            render={<Link href={`${address}?cursor=${encodeURIComponent(changes.nextCursor)}`} />}
            variant="outline"
            tone="neutral"
          >
            {t('older')}
          </LinkButton>
        </div>
      )}
    </>
  );
}
