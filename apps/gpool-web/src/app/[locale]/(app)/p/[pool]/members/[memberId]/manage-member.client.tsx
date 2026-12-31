'use client';

import { Card, useToast } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { useRouter } from '../../../../../../../i18n/navigation.ts';
import { problemCode } from '../../../../../../../lib/api-problems.ts';
import { browserApi } from '../../../../../../../lib/browser-api.ts';
import { type Pool, type PoolMember, poolPath } from '../../../../../../../lib/pools.ts';
import forms from '../../../../../forms.module.css';
import { AskFirst } from '../../../../ask-first.client.tsx';
import page from '../../../../layout.module.css';
import { SavedChoice } from '../../../../saved-choice.client.tsx';

const onePath = '/api/v1/pools/{poolId}/members/{memberId}';

export interface ManageMemberProps {
  readonly pool: Pick<Pool, 'id' | 'shortId' | 'name' | 'joining'>;
  readonly member: Pick<PoolMember, 'id' | 'name' | 'role'>;
}

export function ManageMember({ pool, member: { id: memberId, name, role } }: ManageMemberProps) {
  const t = useTranslations('member');
  const pools = useTranslations('pools');
  const members = useTranslations('members');
  const router = useRouter();
  const toast = useToast();
  const update = browserApi.useMutation('patch', onePath);
  const remove = browserApi.useMutation('delete', onePath);
  const params = { path: { poolId: pool.id, memberId } };

  function failureOf(error: unknown): string {
    switch (problemCode(error)) {
      case 'pool.too_many_admins':
        return t('tooManyAdmins');
      case 'pool_member.not_found':
        return t('gone', { name });
      default:
        return members('failed');
    }
  }

  async function takeOut() {
    try {
      await remove.mutateAsync({ params });
    } catch (error) {
      if (problemCode(error) !== 'pool_member.not_found') {
        throw error;
      }
    }
    toast.show({ message: t('gone', { name }), tone: 'success' });
    router.replace(poolPath(pool.shortId, '/members'));
    router.refresh();
  }

  return (
    <>
      <Card>
        <div className={forms.form}>
          <SavedChoice
            label={t('role')}
            options={[
              { value: 'member', label: t('member') },
              { value: 'admin', label: pools('admin') },
            ]}
            value={role}
            onSave={(chosen) => update.mutateAsync({ params, body: { role: chosen } })}
            failureOf={failureOf}
          />
          <p className={page.hint}>{t('adminMay')}</p>
        </div>
      </Card>
      <AskFirst
        texts={{
          start: t('remove'),
          question:
            pool.joining === 'at_once'
              ? t('removeQuestionAtOnce', { name })
              : t('removeQuestion', { name }),
          confirm: t('removeConfirm'),
          keep: t('removeKeep'),
          failed: members('failed'),
        }}
        onConfirm={takeOut}
      />
    </>
  );
}

export interface StopBeingAdminProps {
  readonly pool: Pick<Pool, 'id' | 'shortId' | 'name' | 'memberId'>;
}

export function StopBeingAdmin({ pool }: StopBeingAdminProps) {
  const t = useTranslations('member');
  const members = useTranslations('members');
  const router = useRouter();
  const toast = useToast();
  const update = browserApi.useMutation('patch', onePath);

  async function stop() {
    try {
      await update.mutateAsync({
        params: { path: { poolId: pool.id, memberId: pool.memberId } },
        body: { role: 'member' },
      });
    } catch (error) {
      if (problemCode(error) !== 'auth.forbidden') {
        throw error;
      }
    }
    toast.show({ message: t('stopped'), tone: 'success' });
    router.replace(poolPath(pool.shortId, '/members'));
    router.refresh();
  }

  return (
    <AskFirst
      texts={{
        start: t('stop'),
        question: t('stopQuestion', { pool: pool.name }),
        confirm: t('stopConfirm'),
        keep: t('stopKeep'),
        failed: members('failed'),
      }}
      onConfirm={stop}
      refusalOf={(error) => (problemCode(error) === 'pool.last_admin' ? t('onlyAdmin') : undefined)}
    />
  );
}
