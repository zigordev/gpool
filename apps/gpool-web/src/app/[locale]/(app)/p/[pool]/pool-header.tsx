import { PageHeader } from '@zigordev/ui';
import { getLocale } from 'next-intl/server';
import type { ReactNode } from 'react';
import type { Pool } from '../../../../../lib/pools.ts';
import { titleOf } from '../../../../../lib/seasons.ts';

export async function poolHeader(pool: Pick<Pool, 'name' | 'season'>, title: ReactNode) {
  const locale = await getLocale();
  return (
    <PageHeader title={title} description={`${pool.name} · ${titleOf(pool.season, locale)}`} />
  );
}
