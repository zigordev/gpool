'use client';

import { useLiveUpdates } from '@zigordev/live/react';
import { useToast } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { useRef } from 'react';
import { useRouter } from '../../../../i18n/navigation.ts';
import { problemCode } from '../../../../lib/api-problems.ts';
import { browserApi } from '../../../../lib/browser-api.ts';
import type { Pool } from '../../../../lib/pools.ts';

export interface LivePoolProps {
  readonly pool: Pick<Pool, 'id' | 'name'>;
}

export function LivePool({ pool }: LivePoolProps) {
  const t = useTranslations('leaving');
  const router = useRouter();
  const toast = useToast();
  const read = browserApi.useMutation('get', '/api/v1/pools/{poolId}');
  const out = useRef(false);

  function leadOut() {
    if (!out.current) {
      out.current = true;
      toast.show({ message: t('notInIt', { pool: pool.name }) });
      router.replace('/pools');
    }
  }

  async function follow() {
    try {
      await read.mutateAsync({ params: { path: { poolId: pool.id } } });
    } catch (error) {
      const code = problemCode(error);
      if (code === undefined) {
        return;
      }
      if (code === 'pool.not_found') {
        leadOut();
      }
    }
    router.refresh();
  }

  useLiveUpdates({ onChange: follow, onResync: follow });
  return null;
}
