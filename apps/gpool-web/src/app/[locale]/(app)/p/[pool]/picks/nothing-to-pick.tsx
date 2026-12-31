import { EmptyState, Icon } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { useMoments } from '../moments.ts';

export interface NothingToPickProps {
  readonly lockedAt: string | undefined;
}

export function NothingToPick({ lockedAt }: NothingToPickProps) {
  const t = useTranslations('picks');
  const { momentOf } = useMoments();
  if (lockedAt !== undefined) {
    return (
      <EmptyState
        icon={<Icon name="lock" />}
        title={t('lockedTitle')}
        description={t('lockedText', { moment: momentOf(lockedAt) })}
      />
    );
  }
  return (
    <EmptyState
      icon={<Icon name="list-checks" />}
      title={t('emptyTitle')}
      description={t('emptyText')}
    />
  );
}
