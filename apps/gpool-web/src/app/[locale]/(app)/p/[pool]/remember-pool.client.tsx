'use client';

import { useEffect } from 'react';
import { lastPoolCookie } from '../../../../../lib/pools.ts';

const aYear = 365 * 24 * 60 * 60 * 1000;

export interface RememberPoolProps {
  readonly shortId: string;
}

export function RememberPool({ shortId }: RememberPoolProps) {
  useEffect(() => {
    globalThis.cookieStore
      ?.set({
        name: lastPoolCookie,
        value: shortId,
        path: '/',
        sameSite: 'lax',
        expires: Date.now() + aYear,
      })
      .catch(() => undefined);
  }, [shortId]);
  return null;
}
