import { LinkButton, PageHeader } from '@zigordev/ui';
import { cookies } from 'next/headers';
import { getLocale, getTranslations } from 'next-intl/server';
import { redirect } from '../../i18n/navigation.ts';
import { signedInUser } from '../../lib/auth.ts';
import { Link } from '../../lib/link.ts';
import { lastPoolCookie, poolPath } from '../../lib/pools.ts';
import { signedInPools } from '../../lib/pools-api.ts';
import styles from './layout.module.css';

export const dynamic = 'force-dynamic';

async function ownPages(): Promise<string> {
  const pools = await signedInPools();
  const last = (await cookies()).get(lastPoolCookie)?.value;
  const pool = pools.find(({ shortId }) => shortId === last) ?? pools[0];
  return pool === undefined ? '/pools' : poolPath(pool.shortId);
}

export default async function Home() {
  if ((await signedInUser()) !== null) {
    redirect({ href: await ownPages(), locale: await getLocale() });
  }
  const t = await getTranslations('home');
  return (
    <>
      <PageHeader title={t('title')} description={t('what')} />
      <div className={styles.actions}>
        <LinkButton render={<Link href="/sign-in" />}>{t('signIn')}</LinkButton>
        <LinkButton render={<Link href="/sign-up" />} variant="outline" tone="neutral">
          {t('signUp')}
        </LinkButton>
      </div>
    </>
  );
}
