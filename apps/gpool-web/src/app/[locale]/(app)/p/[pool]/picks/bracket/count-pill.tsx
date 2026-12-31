import { Pill } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

export interface CountPillProps {
  readonly missing: number;
  readonly children?: ReactNode;
}

export function CountPill({ missing, children }: CountPillProps) {
  const t = useTranslations('picks');
  return (
    <Pill tone={missing === 0 ? 'success' : 'warning'}>
      {missing === 0 ? t('complete') : (children ?? t('missing', { count: missing }))}
    </Pill>
  );
}
