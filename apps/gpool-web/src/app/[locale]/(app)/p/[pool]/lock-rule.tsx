import { useTranslations } from 'next-intl';
import type { PicksLock } from '../../../../../lib/pools.ts';
import { useMoments } from './moments.ts';

export interface LockRuleProps {
  readonly picksLock: PicksLock;
}

export function useLockLabel(): (picksLock: PicksLock) => string {
  const t = useTranslations('locks');
  const { momentOf } = useMoments();
  return (picksLock) => {
    switch (picksLock.at) {
      case 'kick_off':
        return t('kickOff');
      case 'round_start':
        return t('roundStart');
      case 'date':
        return t('on', { moment: momentOf(picksLock.date) });
    }
  };
}

export function LockLabel({ picksLock }: LockRuleProps) {
  return useLockLabel()(picksLock);
}

export function LockRule({ picksLock }: LockRuleProps) {
  const t = useTranslations('locks');
  const { momentOf } = useMoments();
  switch (picksLock.at) {
    case 'kick_off':
      return t('atKickOff');
    case 'round_start':
      return t('atRoundStart');
    case 'date':
      return t('atDate', { moment: momentOf(picksLock.date) });
  }
}
