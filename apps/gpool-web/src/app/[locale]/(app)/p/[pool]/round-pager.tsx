import { Pager } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Link } from '../../../../../lib/link.ts';
import type { NamedPath } from '../../../../../lib/round-choice.ts';

export interface RoundPagerProps {
  readonly name: string;
  readonly detail?: ReactNode;
  readonly before: NamedPath | undefined;
  readonly after: NamedPath | undefined;
}

export function RoundPager({ name, detail, before, after }: RoundPagerProps) {
  const t = useTranslations('matches');
  return (
    <Pager
      label={t('rounds')}
      title={<h2>{name}</h2>}
      detail={detail}
      previous={before && { label: before.name, render: <Link href={before.path} rel="prev" /> }}
      next={after && { label: after.name, render: <Link href={after.path} rel="next" /> }}
    />
  );
}
