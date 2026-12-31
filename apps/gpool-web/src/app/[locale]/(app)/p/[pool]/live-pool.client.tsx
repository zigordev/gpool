'use client';

import type { ChangeMessage } from '@zigordev/live';
import { useLiveUpdates } from '@zigordev/live/react';
import { useToast } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { createContext, type ReactNode, useContext, useEffect, useRef } from 'react';
import { useRouter } from '../../../../../i18n/navigation.ts';
import { problemCode } from '../../../../../lib/api-problems.ts';
import { browserApi } from '../../../../../lib/browser-api.ts';
import type { Pool } from '../../../../../lib/pools.ts';
import { useDrawnAt } from '../../drawn-at.client.tsx';

export interface LivePoolProps {
  readonly pool: Pick<Pool, 'id' | 'name'>;
  readonly children?: ReactNode;
}

type Refresh = () => void;

const PoolRefresh = createContext<Refresh>(() => undefined);
const calmMs = 1_500;

export function usePoolRefresh(): Refresh {
  return useContext(PoolRefresh);
}

export function LivePool({ pool, children }: LivePoolProps) {
  const t = useTranslations('leaving');
  const drawnAt = useDrawnAt();
  const router = useRouter();
  const toast = useToast();
  const read = browserApi.useMutation('get', '/api/v1/pools/{poolId}');
  const out = useRef(false);
  const calm = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(calm.current), []);

  function leadOut() {
    if (!out.current) {
      out.current = true;
      toast.show({ message: t('notInIt', { pool: pool.name }) });
      router.replace('/pools');
    }
  }

  async function follow() {
    clearTimeout(calm.current);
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

  function hear({ changes }: ChangeMessage) {
    if (changes.every(({ type }) => type === 'picks.updated')) {
      clearTimeout(calm.current);
      calm.current = setTimeout(follow, calmMs);
    } else {
      void follow();
    }
  }

  useLiveUpdates({ drawnAt, onChange: hear, onResync: follow });
  return <PoolRefresh value={follow}>{children}</PoolRefresh>;
}
