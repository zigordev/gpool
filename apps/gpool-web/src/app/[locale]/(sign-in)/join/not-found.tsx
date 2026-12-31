import { LinkButton } from '@zigordev/ui';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Link } from '../../../../lib/link.ts';
import { pageMetadata } from '../../page-metadata.ts';
import { PageTitle } from '../../page-title.tsx';
import { Frame } from '../frame.tsx';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('invitation');
  return pageMetadata(t('goneTitle'));
}

export default async function LinkIsGone() {
  const t = await getTranslations('invitation');
  const pools = await getTranslations('pools');
  return (
    <>
      <PageTitle>{t('goneTitle')}</PageTitle>
      <Frame title={t('goneTitle')}>
        <p>{t('goneText')}</p>
        <LinkButton render={<Link href="/pools/join" />} variant="outline" tone="neutral">
          {pools('join')}
        </LinkButton>
      </Frame>
    </>
  );
}
