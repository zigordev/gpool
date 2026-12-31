import { EmptyState, Icon } from '@zigordev/ui';
import { useTranslations } from 'next-intl';

export function NothingToPick() {
  const t = useTranslations('picks');
  return (
    <EmptyState
      icon={<Icon name="list-checks" />}
      title={t('emptyTitle')}
      description={t('emptyText')}
    />
  );
}
