import { LinkButton, PageHeader } from '@zigordev/ui';
import { getTranslations } from 'next-intl/server';
import { Link } from '../../../../../lib/link.ts';
import styles from '../../layout.module.css';

export default async function NoPoolOfYours() {
  const t = await getTranslations('pools');
  const general = await getTranslations('notFound');
  return (
    <>
      <PageHeader title={general('title')} description={t('notYours')} />
      <div className={styles.actions}>
        <LinkButton render={<Link href="/pools" />} variant="outline" tone="neutral">
          {t('toYours')}
        </LinkButton>
      </div>
    </>
  );
}
