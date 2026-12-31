import { useTranslations } from 'next-intl';
import type { PoolChange } from '../../../../../../lib/pools.ts';
import { useMoments } from '../moments.ts';

export function LastChanged({ change }: { readonly change: PoolChange }) {
  const t = useTranslations('rules');
  const history = useTranslations('history');
  const { dayOf } = useMoments();
  const name = change.by ?? history('personGone');
  return t('lastChanged', { when: dayOf(change.createdAt), name });
}
