import { LinkButton } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { Link } from '../../../../../lib/link.ts';
import { poolPath } from '../../../../../lib/pools.ts';

const places = {
  note: '/manage/settings',
  rules: '/manage/scoring',
  locks: '/manage/locks',
} as const;

export interface EditLinkProps {
  readonly shortId: string;
  readonly what: keyof typeof places;
}

export function EditLink({ shortId, what }: EditLinkProps) {
  const t = useTranslations('pool');
  const labels = { note: t('editNote'), rules: t('editRules'), locks: t('editLocks') };
  return (
    <LinkButton
      render={<Link href={poolPath(shortId, places[what])} />}
      variant="outline"
      tone="neutral"
      size="sm"
      aria-label={labels[what]}
    >
      {t('edit')}
    </LinkButton>
  );
}
