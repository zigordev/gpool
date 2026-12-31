import { Hero, LinkButton, Point, Points } from '@zigordev/ui';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { getLocale, getTranslations } from 'next-intl/server';
import { redirect } from '../../../i18n/navigation.ts';
import { signedInUser } from '../../../lib/auth.ts';
import { Link } from '../../../lib/link.ts';
import { withNext } from '../../../lib/paths.ts';
import { lastPoolCookie, poolHome } from '../../../lib/pools.ts';
import { signedInPools } from '../../../lib/pools-api.ts';
import styles from './front.module.css';
import { Picture } from './picture.tsx';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const app = await getTranslations('app');
  const t = await getTranslations('front');
  return { title: `${app('name')} — ${t('title')}`, description: t('description') };
}

async function ownPages(): Promise<string> {
  const pools = await signedInPools();
  const last = (await cookies()).get(lastPoolCookie)?.value;
  const pool = pools.find(({ shortId }) => shortId === last) ?? pools[0];
  return pool === undefined ? '/pools' : poolHome(pool.shortId);
}

export default async function Front() {
  if ((await signedInUser()) !== null) {
    redirect({ href: await ownPages(), locale: await getLocale() });
  }
  const t = await getTranslations('front');
  const pools = await getTranslations('pools');
  const signIn = await getTranslations('signIn');
  return (
    <div className={styles.page}>
      <Hero
        label={t('label')}
        title={t('title')}
        description={t('description')}
        actions={
          <>
            <LinkButton render={<Link href={withNext('/sign-up', '/pools/new')} />} size="lg">
              {pools('make')}
            </LinkButton>
            <LinkButton
              render={<Link href="/sign-in" />}
              size="lg"
              variant="outline"
              tone="neutral"
            >
              {signIn('title')}
            </LinkButton>
          </>
        }
        media={<Picture />}
      />
      <Points>
        <Point icon="list-checks" title={t('pickTitle')}>
          {t('pickText')}
        </Point>
        <Point icon="trophy" title={t('standingsTitle')}>
          {t('standingsText')}
        </Point>
        <Point icon="sliders-horizontal" title={t('rulesTitle')}>
          {t('rulesText')}
        </Point>
      </Points>
    </div>
  );
}
