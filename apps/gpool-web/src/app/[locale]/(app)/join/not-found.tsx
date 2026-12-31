import { LinkButton, PageHeader } from '@zigordev/ui';
import { getTranslations } from 'next-intl/server';
import { Link } from '../../../../lib/link.ts';
import styles from '../layout.module.css';

export default async function LinkIsGone() {
  const t = await getTranslations('invitation');
  const pools = await getTranslations('pools');
  return (
    <>
      <PageHeader title={t('goneTitle')} description={t('goneText')} />
      <div className={styles.actions}>
        <LinkButton render={<Link href="/pools/join" />} variant="outline" tone="neutral">
          {pools('join')}
        </LinkButton>
      </div>
    </>
  );
}
