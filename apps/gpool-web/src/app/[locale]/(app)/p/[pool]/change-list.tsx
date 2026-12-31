import { ActivityItem, ActivityList } from '@zigordev/ui';
import { useFormatter, useTranslations } from 'next-intl';
import type { PoolChange } from '../../../../../lib/pools.ts';
import { matchScoreLines, useLineTitles } from '../../rule-lines.ts';
import { useLockLabel } from './lock-rule.tsx';
import { useMoments } from './moments.ts';

export interface ChangeListProps {
  readonly changes: readonly PoolChange[];
}

export function ChangeList({ changes }: ChangeListProps) {
  const t = useTranslations('history');
  const format = useFormatter();
  const { momentOf } = useMoments();
  const titles = useLineTitles();
  const lockLabel = useLockLabel();

  function changesIn({ before, after }: NonNullable<PoolChange['rules']>): string[] {
    return matchScoreLines
      .map((line) => ({
        rule: titles[line],
        before: before.matchScores[line],
        after: after.matchScores[line],
      }))
      .filter((points) => points.before !== points.after)
      .map((points) => t('fromTo', points));
  }

  function locksIn(locks: PoolChange['picksLock']) {
    return locks && { before: lockLabel(locks.before), after: lockLabel(locks.after) };
  }

  function textOf(change: PoolChange): string {
    const { kind, by, about, rules } = change;
    const name = by ?? t('someone');
    const person = about ?? t('personGone');
    const changes = rules === null ? [] : changesIn(rules);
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
      case 'rules_changed':
        return t('rulesChanged', { name, changes: format.list(changes) });
      case 'name_changed':
        return t('nameChanged', { name, ...change.name });
      case 'limit_changed':
        return t('limitChanged', { name, ...change.memberLimit });
      case 'lock_changed':
        return t('lockChanged', { name, ...locksIn(change.picksLock) });
      case 'note_pinned':
        return t('notePinned', { name });
      case 'note_removed':
        return t('noteRemoved', { name });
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
