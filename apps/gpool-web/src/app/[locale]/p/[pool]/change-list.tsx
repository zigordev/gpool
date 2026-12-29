import { ActivityItem, ActivityList } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import type { PoolChange } from '../../../../lib/pools.ts';
import { useMoments } from './moments.ts';

export interface ChangeListProps {
  readonly changes: readonly PoolChange[];
}

export function ChangeList({ changes }: ChangeListProps) {
  const t = useTranslations('history');
  const { momentOf } = useMoments();

  function textOf({ kind, by, about }: PoolChange): string {
    const name = by ?? t('someone');
    const person = about ?? t('personGone');
    switch (kind) {
      case 'pool_made':
        return t('poolMade', { name });
      case 'member_joined':
        return t('joined', { name });
      case 'member_let_in':
        return about === null ? t('letSomeoneIn', { name }) : t('letIn', { name, person: about });
      case 'joining_at_once':
        return t('joiningAtOnce', { name });
      case 'joining_after_approval':
        return t('joiningAfterApproval', { name });
      case 'link_replaced':
        return t('linkReplaced', { name });
      case 'member_left':
        return t('left', { name });
      case 'member_removed':
        return t('removed', { name, person });
      case 'admin_named':
        return t('adminNamed', { name, person });
      case 'admin_revoked':
        return t('adminRevoked', { name, person });
      case 'admin_stepped_down':
        return t('adminSteppedDown', { name });
      case 'admin_passed_on':
        return t('adminPassedOn', { name: about ?? t('someone') });
    }
  }

  return (
    <ActivityList>
      {changes.map((change) => (
        <ActivityItem key={change.id} dateTime={change.createdAt} time={momentOf(change.createdAt)}>
          {textOf(change)}
        </ActivityItem>
      ))}
    </ActivityList>
  );
}
