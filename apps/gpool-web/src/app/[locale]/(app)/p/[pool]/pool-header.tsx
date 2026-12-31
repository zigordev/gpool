import { PageHeader } from '@zigordev/ui';
import { getLocale } from 'next-intl/server';
import type { Pool } from '../../../../../lib/pools.ts';
import { titleOf } from '../../../../../lib/seasons.ts';
import { PoolTitle } from './pool-title.tsx';

export async function poolHeader(
  pool: Pick<Pool, 'name' | 'season'>,
  title: string,
  round?: string
) {
  const locale = await getLocale();
  return (
    <>
      <PoolTitle pool={pool} names={[title, round]} />
      <PageHeader title={title} description={`${pool.name} · ${titleOf(pool.season, locale)}`} />
    </>
  );
}
