'use client';

import { useToast } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { useRouter } from '../../../../i18n/navigation.ts';
import { problemCode } from '../../../../lib/api-problems.ts';
import { browserApi } from '../../../../lib/browser-api.ts';
import type { Pool } from '../../../../lib/pools.ts';
import { AskFirst } from '../ask-first.client.tsx';

export interface LeavePoolProps {
  readonly pool: Pick<
    Pool,
    'id' | 'name' | 'joining' | 'memberId' | 'memberCount' | 'requestCount'
  >;
  readonly nextAdmin: string | null;
  readonly focusAfterwards: string;
}

export function LeavePool({
  pool: { id: poolId, name: pool, joining, memberId, memberCount, requestCount },
  nextAdmin,
  focusAfterwards,
}: LeavePoolProps) {
  const t = useTranslations('leaving');
  const members = useTranslations('members');
  const router = useRouter();
  const toast = useToast();
  const remove = browserApi.useMutation('delete', '/api/v1/pools/{poolId}/members/{memberId}');
  const last = memberCount === 1;

  function question(): string {
    if (last) {
      return requestCount ? t('closesAsked', { pool }) : t('closes', { pool });
    }
    if (nextAdmin !== null) {
      return t('passesOn', { pool, name: nextAdmin });
    }
    return joining === 'at_once' ? t('questionAtOnce', { pool }) : t('question', { pool });
  }

  async function leave() {
    try {
      await remove.mutateAsync({ params: { path: { poolId, memberId } } });
    } catch (error) {
      if (problemCode(error) !== 'pool.not_found') {
        throw error;
      }
    }
    toast.show({ message: t('left', { pool }), tone: 'success' });
    document.getElementById(focusAfterwards)?.focus();
    router.refresh();
  }

  return (
    <AskFirst
      texts={{
        start: t('start'),
        question: question(),
        confirm: t('confirm'),
        keep: t('keep'),
        failed: members('failed'),
      }}
      tone={last ? 'danger' : 'neutral'}
      onConfirm={leave}
    />
  );
}
