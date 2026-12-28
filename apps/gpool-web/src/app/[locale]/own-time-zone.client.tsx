'use client';

import { useTimeZone } from 'next-intl';
import { useEffect } from 'react';
import { setTimeZone } from './time-zone.ts';

export function OwnTimeZone() {
  const shown = useTimeZone();
  useEffect(() => {
    const own = new Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (own !== shown) {
      void setTimeZone(own);
    }
  }, [shown]);
  return null;
}
