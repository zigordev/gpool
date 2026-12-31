'use client';

import { useToast } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { useRouter } from '../../../../../../i18n/navigation.ts';
import { browserApi } from '../../../../../../lib/browser-api.ts';
import type { Pool } from '../../../../../../lib/pools.ts';
import forms from '../../../../forms.module.css';
import { AskFirst } from '../../../ask-first.client.tsx';
import { SavedChoice } from '../../../saved-choice.client.tsx';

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
  const params = { path: { poolId } };

  async function makeNewLink() {
    await replace.mutateAsync({ params });
    toast.show({ message: t('newLinkReady'), tone: 'success' });
    router.refresh();
  }

  return (
    <div className={forms.form}>
      <SavedChoice
        label={t('how')}
        options={[
          { value: 'at_once', label: t('atOnce') },
          { value: 'after_approval', label: t('afterApproval') },
        ]}
        value={joining}
        onSave={(chosen) => update.mutateAsync({ params, body: { joining: chosen } })}
        failureOf={() => t('failed')}
      />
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
