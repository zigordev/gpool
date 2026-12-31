'use client';

import { Alert, Button } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { useRouter } from '../../../../i18n/navigation.ts';
import { problemCode } from '../../../../lib/api-problems.ts';
import { browserApi } from '../../../../lib/browser-api.ts';
import { useKeptPress } from '../../../../lib/early-press.client.ts';
import { poolHome } from '../../../../lib/pools.ts';
import styles from './join.module.css';

export interface JoinPoolProps {
  readonly code: string;
  readonly pool: string;
  readonly atOnce: boolean;
}

export function JoinPool({ code, pool, atOnce }: JoinPoolProps) {
  const t = useTranslations('invitation');
  const pools = useTranslations('poolForm');
  const problems = useTranslations('problems');
  const router = useRouter();
  const accept = browserApi.useMutation('post', '/api/v1/invitations/acceptances');
  const [joining, startJoining] = useTransition();
  const [failure, setFailure] = useState<string | null>(null);

  function whyNot(error: unknown): string | null {
    switch (problemCode(error)) {
      case 'pool.full':
      case 'invitation.not_found':
        return null;
      case 'pool.too_many':
        return pools('tooMany');
      case 'request.rate_limited':
        return problems('tooMany');
      default:
        return t('failed');
    }
  }

  async function join() {
    try {
      const { shortId } = await accept.mutateAsync({ body: { code } });
      setFailure(null);
      if (shortId !== null) {
        router.push(poolHome(shortId));
      }
      router.refresh();
    } catch (error) {
      const reason = whyNot(error);
      setFailure(reason);
      if (reason === null) {
        router.refresh();
      }
    }
  }

  const early = useKeptPress(() => startJoining(join));

  return (
    <form
      className={styles.ways}
      action={early}
      onSubmit={(event) => {
        event.preventDefault();
        startJoining(join);
      }}
    >
      <Button type="submit" size="lg" loading={joining}>
        {atOnce ? t('join', { pool }) : t('ask', { pool })}
      </Button>
      {failure === null ? null : <Alert tone="danger">{failure}</Alert>}
    </form>
  );
}
