'use client';

import { useTimeZone } from 'next-intl';
import { useEffect } from 'react';
import { ownTimeZone } from '../../../lib/time-zone.ts';
import { setTimeZone } from './time-zone.ts';

export function OwnTimeZone() {
  const shown = useTimeZone();
  useEffect(() => {
    const own = ownTimeZone();
    if (own !== shown) {
      void setTimeZone(own);
    }
  }, [shown]);
  return null;
}
