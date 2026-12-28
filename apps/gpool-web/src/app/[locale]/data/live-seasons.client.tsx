'use client';

import { useLiveUpdates } from '@zigordev/live/react';
import { useRouter } from '../../../i18n/navigation.ts';

export function LiveSeasons() {
  const router = useRouter();
  const refresh = () => router.refresh();
  useLiveUpdates({ onChange: refresh, onResync: refresh });
  return null;
}
