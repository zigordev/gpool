import { LinkButton, PageHeader } from '@zigordev/ui';
import { getTranslations } from 'next-intl/server';
import { signedInUser } from '../../lib/auth.ts';
import { Link } from '../../lib/link.ts';
import styles from './layout.module.css';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const t = await getTranslations('home');
  const user = await signedInUser();
  return (
    <>
      <PageHeader title={t('title')} description={t('what')} />
      <div className={styles.actions}>
        {user === null ? (
          <>
            <LinkButton render={<Link href="/sign-in" />}>{t('signIn')}</LinkButton>
            <LinkButton render={<Link href="/sign-up" />} variant="outline" tone="neutral">
              {t('signUp')}
            </LinkButton>
          </>
        ) : (
          <LinkButton render={<Link href="/account" />}>{t('account')}</LinkButton>
        )}
      </div>
    </>
  );
}
