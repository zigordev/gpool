import { getTranslations } from 'next-intl/server';
import { momentNames } from '../../../../../lib/moment-names.ts';
import { lockPlanOf } from '../../../../../lib/pool-matches.ts';
import type { PoolRoundDetail } from '../../../../../lib/pools.ts';

export async function lockLine({
  asOf,
  matches,
}: Pick<PoolRoundDetail, 'asOf' | 'matches'>): Promise<string | null> {
  const plan = lockPlanOf(matches);
  if (plan === undefined) {
    return null;
  }
  const t = await getTranslations('locks');
  const { near, day, time } = (await momentNames(asOf))(plan.last);
  switch (plan.how) {
    case 'at_kick_off':
      return t('atKickOff');
    case 'together':
      return t('together', { count: plan.count, near, day, time });
    case 'by_then':
      return t('byThen', { near, day, time });
  }
}
