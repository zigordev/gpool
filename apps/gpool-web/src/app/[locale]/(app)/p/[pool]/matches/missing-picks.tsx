import { Alert, LinkButton } from '@zigordev/ui';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Link } from '../../../../../../lib/link.ts';
import { momentNames } from '../../../../../../lib/moment-names.ts';
import { lockPlanOf } from '../../../../../../lib/pool-matches.ts';
import type { PoolRound, PoolRoundDetail } from '../../../../../../lib/pools.ts';
import page from '../../../layout.module.css';

export interface MissingPicksWords {
  readonly pathOf: (round: PoolRound) => string;
  readonly nameOf: ((round: PoolRound) => string) | null;
}

export async function missingPicks(
  rounds: readonly PoolRoundDetail[],
  { pathOf, nameOf }: MissingPicksWords
) {
  const [round] = rounds;
  const missing = rounds
    .flatMap(({ matches }) => matches)
    .filter(({ open, pick }) => open && pick === null)
    .map(({ locksAt }) => locksAt)
    .sort();
  const [first] = missing;
  if (round === undefined || first === undefined) {
    return null;
  }
  const t = await getTranslations('matches');
  const picks = await getTranslations('picks');
  const format = await getFormatter();
  const { near, day, time } = (await momentNames(round.asOf))(first);
  const count = missing.length;
  const together = missing.at(-1) === first ? 'all' : 'first';
  const firstLock = t('firstLock', { which: count === 1 ? 'one' : together, near, day, time });
  const isSaidAbove = nameOf === null && lockPlanOf(round)?.how === 'together';
  return (
    <Alert tone="warning" title={picks('missing', { count })}>
      <div className={page.column}>
        {isSaidAbove ? null : (
          <p>{nameOf === null ? firstLock : `${format.list(rounds.map(nameOf))} · ${firstLock}`}</p>
        )}
        <div className={isSaidAbove ? page.answers : page.actions}>
          <LinkButton render={<Link href={pathOf(round)} />}>{t('toPicks')}</LinkButton>
        </div>
      </div>
    </Alert>
  );
}
