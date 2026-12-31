'use client';

import { Button, useToast } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { useRouter } from '../../../../../../i18n/navigation.ts';
import { problemCode } from '../../../../../../lib/api-problems.ts';
import { browserApi } from '../../../../../../lib/browser-api.ts';
import type { PoolRequest } from '../../../../../../lib/pools.ts';
import page from '../../../layout.module.css';

export interface DecideProps {
  readonly poolId: string;
  readonly request: Pick<PoolRequest, 'id' | 'name'>;
  readonly focusAfterwards: string;
}

type Decision = 'let-in' | 'decline';

export function Decide({ poolId, request: { id, name }, focusAfterwards }: DecideProps) {
  const t = useTranslations('members');
  const router = useRouter();
  const toast = useToast();
  const letIn = browserApi.useMutation('post', '/api/v1/pools/{poolId}/members');
  const decline = browserApi.useMutation('delete', '/api/v1/pools/{poolId}/requests/{requestId}');
  const [busy, startDeciding] = useTransition();
  const [decision, setDecision] = useState<Decision | null>(null);

  async function send(chosen: Decision): Promise<string> {
    if (chosen === 'let-in') {
      await letIn.mutateAsync({ params: { path: { poolId } }, body: { requestId: id } });
      return t('isIn', { name });
    }
    await decline.mutateAsync({ params: { path: { poolId, requestId: id } } });
    return t('isDeclined', { name });
  }

  function decide(chosen: Decision) {
    setDecision(chosen);
    startDeciding(async () => {
      try {
        toast.show({ message: await send(chosen), tone: 'success' });
      } catch (error) {
        if (problemCode(error) !== 'pool_request.not_found') {
          toast.show({ message: t('failed'), tone: 'danger' });
          return;
        }
        toast.show({ message: t('decidedAlready') });
      }
      document.getElementById(focusAfterwards)?.focus();
      router.refresh();
    });
  }

  return (
    <div className={page.actions}>
      <Button
        size="sm"
        loading={busy && decision === 'let-in'}
        disabled={busy}
        onClick={() => decide('let-in')}
      >
        {t('letIn')}
      </Button>
      <Button
        variant="ghost"
        tone="neutral"
        size="sm"
        loading={busy && decision === 'decline'}
        disabled={busy}
        onClick={() => decide('decline')}
      >
        {t('decline')}
      </Button>
    </div>
  );
}
