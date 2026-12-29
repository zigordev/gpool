import type { ReactNode } from 'react';
import { signedInPools } from '../../../../lib/pools-api.ts';
import { OwnTimeZone } from '../../own-time-zone.client.tsx';
import { LivePool } from './live-pool.client.tsx';
import { RememberPool } from './remember-pool.client.tsx';

interface PoolLayoutProps {
  readonly children: ReactNode;
  readonly params: Promise<{ readonly pool: string }>;
}

export default async function PoolLayout({ children, params }: PoolLayoutProps) {
  const { pool } = await params;
  const mine = (await signedInPools()).find(({ shortId }) => shortId === pool);
  return (
    <>
      {mine === undefined ? null : (
        <>
          <OwnTimeZone />
          <LivePool pool={{ id: mine.id, name: mine.name }} />
          <RememberPool shortId={mine.shortId} />
        </>
      )}
      {children}
    </>
  );
}
