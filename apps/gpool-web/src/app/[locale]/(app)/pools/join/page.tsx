import { PageHeader } from '@zigordev/ui';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { signedInUser } from '../../../../../lib/auth.ts';
import { pageMetadata } from '../../../page-metadata.ts';
import { crumbs } from '../../crumbs.tsx';
import { EnterCode } from './enter-code.client.tsx';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('pools');
  return pageMetadata(t('join'));
}

export default async function Join() {
  const user = await signedInUser();
  const pools = await getTranslations('pools');
  const title = pools('join');
  return (
    <>
      <PageHeader
        breadcrumbs={
          user === null ? null : await crumbs([{ href: '/pools', label: pools('title') }], title)
        }
        title={title}
      />
      <EnterCode />
    </>
  );
}
