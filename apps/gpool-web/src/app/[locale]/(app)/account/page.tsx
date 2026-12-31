import { PageHeader } from '@zigordev/ui';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { requireUser } from '../../../../lib/auth.ts';
import { myPools, nextAdminOf } from '../../../../lib/pools-api.ts';
import { pageMetadata } from '../../page-metadata.ts';
import { LivePage } from '../live-page.client.tsx';
import { AccountActions } from './account-actions.client.tsx';
import { YourPools } from './your-pools.tsx';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('account');
  return pageMetadata(t('title'));
}

export default async function Account() {
  const user = await requireUser('/account');
  const pools = await myPools();
  const t = await getTranslations('account');
  const theirs = await Promise.all(
    pools.map(async (pool) => ({ pool, nextAdmin: (await nextAdminOf(pool))?.name ?? null }))
  );
  return (
    <>
      <LivePage key={pools.map(({ shortId }) => shortId).join()} />
      <PageHeader
        title={t('title')}
        description={t('who', { name: user.name, email: user.email })}
      />
      <AccountActions>
        <YourPools pools={theirs} />
      </AccountActions>
    </>
  );
}
