import { Alert, LinkButton } from '@zigordev/ui';
import { getFormatter, getTranslations } from 'next-intl/server';
import { dayNames } from '../../../../../../lib/day-names.ts';
import { timeFormat } from '../../../../../../lib/kick-offs.ts';
import { Link } from '../../../../../../lib/link.ts';
import type { PoolRoundDetail } from '../../../../../../lib/pools.ts';
import page from '../../../layout.module.css';

export async function missingPicks(
  { asOf, missingPicks: count, matches }: PoolRoundDetail,
  picksPath: string,
  round?: string
) {
  const first = matches.find(({ open, pick }) => open && pick === null);
  if (first === undefined) {
    return null;
  }
  const t = await getTranslations('matches');
  const picks = await getTranslations('picks');
  const format = await getFormatter();
  const { near, date } = (await dayNames(asOf))(first.locksAt);
  const firstLock = t('firstLock', {
    count,
    near: near ?? 'other',
    day: date,
    time: format.dateTime(new Date(first.locksAt), timeFormat),
  });
  return (
    <Alert tone="warning" title={picks('missing', { count })}>
      <div className={page.column}>
        <p>{round === undefined ? firstLock : `${round} · ${firstLock}`}</p>
        <div className={page.actions}>
          <LinkButton render={<Link href={picksPath} />}>{t('toPicks')}</LinkButton>
        </div>
      </div>
    </Alert>
  );
}
