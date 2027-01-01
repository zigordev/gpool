import { Icon } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import styles from './bracket.module.css';

export function NotSaved() {
  const t = useTranslations('picks');
  return (
    <span className={styles.unsaved}>
      <Icon name="circle-alert" />
      <span className="ds-visually-hidden">{t('unsaved')}</span>
    </span>
  );
}
