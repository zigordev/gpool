'use client';

import { Segment, SegmentedControl, useToast } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { startTransition, useOptimistic } from 'react';
import { useRouter } from '../../../../../i18n/navigation.ts';
import { browserApi } from '../../../../../lib/browser-api.ts';
import type { Pool } from '../../../../../lib/pools.ts';
import { AskFirst } from '../../../ask-first.client.tsx';
import forms from '../../../forms.module.css';
import styles from './members.module.css';

export interface HowPeopleJoinProps {
  readonly poolId: string;
  readonly joining: Pool['joining'];
}

export function HowPeopleJoin({ poolId, joining }: HowPeopleJoinProps) {
  const t = useTranslations('members');
  const router = useRouter();
  const toast = useToast();
  const update = browserApi.useMutation('patch', '/api/v1/pools/{poolId}');
  const replace = browserApi.useMutation('post', '/api/v1/pools/{poolId}/invitations');
  const [shown, show] = useOptimistic(joining);
  const params = { path: { poolId } };

  function choose(next: Pool['joining']) {
    if (next === shown) {
      return;
    }
    startTransition(async () => {
      show(next);
      try {
        await update.mutateAsync({ params, body: { joining: next } });
        router.refresh();
      } catch {
        toast.show({ message: t('failed'), tone: 'danger' });
      }
    });
  }

  async function makeNewLink() {
    await replace.mutateAsync({ params });
    toast.show({ message: t('newLinkReady'), tone: 'success' });
    router.refresh();
  }

  return (
    <div className={forms.form}>
      <div className={styles.how}>
        <span className={styles.hint}>{t('how')}</span>
        <SegmentedControl label={t('how')}>
          <Segment current={shown === 'at_once'} onClick={() => choose('at_once')}>
            {t('atOnce')}
          </Segment>
          <Segment current={shown === 'after_approval'} onClick={() => choose('after_approval')}>
            {t('afterApproval')}
          </Segment>
        </SegmentedControl>
      </div>
      <AskFirst
        texts={{
          start: t('newLink'),
          question: t('newLinkQuestion'),
          confirm: t('newLinkConfirm'),
          keep: t('newLinkKeep'),
          failed: t('failed'),
        }}
        tone="neutral"
        staysAfterwards
        onConfirm={makeNewLink}
      />
    </div>
  );
}
