import type { ReactNode } from 'react';
import { signedInPools } from '../../../../lib/pools-api.ts';
import { LivePage } from '../../live-page.client.tsx';
import { OwnTimeZone } from '../../own-time-zone.client.tsx';
import { RememberPool } from './remember-pool.client.tsx';

interface PoolLayoutProps {
  readonly children: ReactNode;
  readonly params: Promise<{ readonly pool: string }>;
}

export default async function PoolLayout({ children, params }: PoolLayoutProps) {
  const { pool } = await params;
  const mine = (await signedInPools()).some(({ shortId }) => shortId === pool);
  return (
    <>
      {mine ? (
        <>
          <OwnTimeZone />
          <LivePage />
          <RememberPool shortId={pool} />
        </>
      ) : null}
      {children}
    </>
  );
}
