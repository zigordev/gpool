'use client';

import { useEffect, useEffectEvent } from 'react';
import { usePoolRefresh } from './live-pool.client.tsx';

export interface LockWatchProps {
  readonly asOf: string;
  readonly next: string | undefined;
}

const longestWaitMs = 86_400_000;
const spreadMs = 2_000;

export function LockWatch({ asOf, next }: LockWatchProps) {
  const refresh = useEffectEvent(usePoolRefresh());
  useEffect(() => {
    if (next === undefined) {
      return;
    }
    const wait = Date.parse(next) - Date.parse(asOf) + spreadMs * Math.random();
    const timer = setTimeout(() => refresh(), Math.min(wait, longestWaitMs));
    return () => clearTimeout(timer);
  }, [asOf, next]);
  return null;
}
