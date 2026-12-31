import { LinkButton, PageHeader } from '@zigordev/ui';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Link } from '../../../../../lib/link.ts';
import { pageMetadata } from '../../../page-metadata.ts';
import { PageTitle } from '../../../page-title.tsx';
import styles from '../../layout.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('notFound');
  return pageMetadata(t('title'));
}

export default async function NoPoolOfYours() {
  const t = await getTranslations('pools');
  const general = await getTranslations('notFound');
  return (
    <>
      <PageTitle>{general('title')}</PageTitle>
      <PageHeader title={general('title')} description={t('notYours')} />
      <div className={styles.actions}>
        <LinkButton render={<Link href="/pools" />} variant="outline" tone="neutral">
          {t('toYours')}
        </LinkButton>
      </div>
    </>
  );
}
