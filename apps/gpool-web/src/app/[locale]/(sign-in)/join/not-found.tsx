import { LinkButton } from '@zigordev/ui';
import { getTranslations } from 'next-intl/server';
import { Link } from '../../../../lib/link.ts';
import { Frame } from '../frame.tsx';

export default async function LinkIsGone() {
  const t = await getTranslations('invitation');
  const pools = await getTranslations('pools');
  return (
    <Frame title={t('goneTitle')}>
      <p>{t('goneText')}</p>
      <LinkButton render={<Link href="/pools/join" />} variant="outline" tone="neutral">
        {pools('join')}
      </LinkButton>
    </Frame>
  );
}
