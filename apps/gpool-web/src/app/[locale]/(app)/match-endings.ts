import { useTranslations } from 'next-intl';
import type { Result } from '../../../lib/seasons.ts';

type Ended = Pick<Result, 'afterExtraTime' | 'shootOut'>;

export function useMatchEnding(): (result: Ended) => string | null {
  const t = useTranslations('match');
  return ({ afterExtraTime, shootOut }) => {
    if (shootOut !== null) {
      return t('onPenalties', { home: shootOut.home, away: shootOut.away });
    }
    return afterExtraTime === null ? null : t('afterExtraTime');
  };
}
