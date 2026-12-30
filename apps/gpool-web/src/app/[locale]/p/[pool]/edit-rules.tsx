import { LinkButton } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { Link } from '../../../../lib/link.ts';
import { poolPath } from '../../../../lib/pools.ts';

export function EditRules({ shortId }: { readonly shortId: string }) {
  const t = useTranslations('rules');
  return (
    <LinkButton
      render={<Link href={poolPath(shortId, '/manage/scoring')} />}
      variant="outline"
      tone="neutral"
      size="sm"
    >
      {t('edit')}
    </LinkButton>
  );
}
