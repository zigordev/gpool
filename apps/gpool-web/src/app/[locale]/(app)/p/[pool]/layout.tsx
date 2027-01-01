import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { signedInPools } from '../../../../../lib/pools-api.ts';
import { OwnTimeZone } from '../../own-time-zone.client.tsx';
import { BracketSaver } from './bracket-saver.client.tsx';
import { LivePool } from './live-pool.client.tsx';
import { PickSaver } from './pick-saver.client.tsx';
import { RememberPool } from './remember-pool.client.tsx';

export const metadata: Metadata = { title: null };

interface PoolLayoutProps {
  readonly children: ReactNode;
  readonly params: Promise<{ readonly pool: string }>;
}

export default async function PoolLayout({ children, params }: PoolLayoutProps) {
  const { pool } = await params;
  const mine = (await signedInPools()).find(({ shortId }) => shortId === pool);
  if (mine === undefined) {
    return children;
  }
  return (
    <LivePool key={mine.id} pool={{ id: mine.id, name: mine.name }}>
      <OwnTimeZone />
      <RememberPool shortId={mine.shortId} />
      <PickSaver poolId={mine.id}>
        <BracketSaver poolId={mine.id}>{children}</BracketSaver>
      </PickSaver>
    </LivePool>
  );
}
