import type { Pool } from '../../../../../lib/pools.ts';
import { PageTitle } from '../../../page-title.tsx';

interface PoolTitleProps {
  readonly pool: Pick<Pool, 'name'>;
  readonly names: readonly (string | undefined)[];
}

export function PoolTitle({ pool, names }: PoolTitleProps) {
  const shown = [...names, pool.name].filter((name) => name !== undefined);
  return <PageTitle>{shown.join(' · ')}</PageTitle>;
}
