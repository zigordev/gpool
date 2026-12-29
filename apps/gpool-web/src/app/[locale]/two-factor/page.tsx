import { PageHeader } from '@zigordev/ui';
import { getTranslations } from 'next-intl/server';
import { localPath } from '../../../lib/paths.ts';
import { TwoFactorForm } from './two-factor-form.client.tsx';

export const dynamic = 'force-dynamic';

interface TwoFactorProps {
  readonly searchParams: Promise<{ readonly next?: string }>;
}

export default async function TwoFactor({ searchParams }: TwoFactorProps) {
  const t = await getTranslations('twoFactor');
  return (
    <>
      <PageHeader title={t('title')} />
      <TwoFactorForm next={localPath((await searchParams).next)} />
    </>
  );
}
