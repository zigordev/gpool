import { getTranslations } from 'next-intl/server';
import { momentNames } from '../../../../../lib/moment-names.ts';
import { type LockingRound, lockPlanOf } from '../../../../../lib/pool-matches.ts';

export async function lockLine(round: LockingRound): Promise<string | null> {
  const plan = lockPlanOf(round);
  if (plan === undefined) {
    return null;
  }
  const t = await getTranslations('locks');
  const { near, day, time } = (await momentNames(round.asOf))(plan.last);
  switch (plan.how) {
    case 'at_kick_off':
      return t('atKickOff');
    case 'together':
      return t('together', { count: plan.count, near, day, time });
    case 'by_then':
      return t('byThen', { near, day, time });
  }
}
