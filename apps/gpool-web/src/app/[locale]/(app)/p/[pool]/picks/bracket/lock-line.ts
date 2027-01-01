import { getTranslations } from 'next-intl/server';
import { momentNames } from '../../../../../../../lib/moment-names.ts';
import type { BracketPicks, Pool } from '../../../../../../../lib/pools.ts';

export async function bracketLockLine(
  { picksLock }: Pick<Pool, 'picksLock'>,
  { asOf, locksAt }: Pick<BracketPicks, 'asOf' | 'locksAt'>
): Promise<string | null> {
  if (locksAt === null) {
    return null;
  }
  const t = await getTranslations('bracket');
  const { near, day, time } = (await momentNames(asOf))(locksAt);
  if (locksAt <= asOf) {
    return t('locked', { near, day, time });
  }
  if (picksLock.at === 'date' && picksLock.date === locksAt) {
    const locks = await getTranslations('locks');
    return locks('together', { count: 1, near, day, time });
  }
  return t('locks', { near, day, time });
}
