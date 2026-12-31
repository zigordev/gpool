import { Avatar, Card, EmptyState, Icon, List, ListRow, Meter, Pill } from '@zigordev/ui';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { Link } from '../../../../../../lib/link.ts';
import type { NamedMoment } from '../../../../../../lib/moment-names.ts';
import { spreadOf } from '../../../../../../lib/pool-matches.ts';
import type { MemberPick, PoolMatch } from '../../../../../../lib/pools.ts';
import styles from './matches.module.css';

export interface EveryonesPicksProps {
  readonly match: PoolMatch;
  readonly lock: NamedMoment;
  readonly pathOf: (memberId: string) => string;
}

export function EveryonesPicks({ match, lock, pathOf }: EveryonesPicksProps) {
  const t = useTranslations('matches');
  const { homeTeam, awayTeam, picks, result } = match;
  const { near, day, time } = lock;
  if (picks === null) {
    return (
      <EmptyState
        icon={<Icon name="lock" />}
        title={t('hiddenTitle', { near, day, time })}
        description={t('hiddenText')}
      />
    );
  }
  return (
    <>
      {homeTeam === null || awayTeam === null ? null : (
        <Spread picks={picks} teams={[homeTeam, awayTeam]} />
      )}
      <Card>
        <People picks={picks} finished={result !== null} pathOf={pathOf} />
      </Card>
    </>
  );
}

interface SpreadProps {
  readonly picks: readonly MemberPick[];
  readonly teams: readonly [NonNullable<PoolMatch['homeTeam']>, NonNullable<PoolMatch['awayTeam']>];
}

function Spread({ picks, teams: [homeTeam, awayTeam] }: SpreadProps) {
  const t = useTranslations('matches');
  const locale = useLocale();
  const format = useFormatter();
  const spread = spreadOf(picks);
  if (spread === null) {
    return null;
  }
  const shares = [
    { end: 'home', share: spread.home, label: t('wins', { team: homeTeam.names[locale] }) },
    { end: 'draw', share: spread.draw, label: t('draw') },
    { end: 'away', share: spread.away, label: t('wins', { team: awayTeam.names[locale] }) },
  ];
  return (
    <Card>
      <ul className={styles.shares}>
        {shares.map(({ end, share, label }) => (
          <li key={end}>
            <div className={styles.share}>
              <span>{label}</span>
              <span>{format.number(share, { style: 'percent' })}</span>
            </div>
            <Meter value={share} max={1} aria-hidden="true" />
          </li>
        ))}
      </ul>
      {spread.popular.length === 0 ? null : (
        <ul className={styles.scores}>
          {spread.popular.map(({ home, away, count }) => (
            <li key={`${home}-${away}`}>
              <Pill tone="neutral">{t('pickedBy', { count, home, away })}</Pill>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

interface PeopleProps extends Pick<EveryonesPicksProps, 'pathOf'> {
  readonly picks: readonly MemberPick[];
  readonly finished: boolean;
}

function People({ picks, finished, pathOf }: PeopleProps) {
  const t = useTranslations('matches');
  const people = useTranslations('members');
  const format = useFormatter();
  return (
    <List>
      {picks.map(({ id, name, you, pick, earned }) => (
        <ListRow
          key={id}
          render={<Link href={pathOf(id)} prefetch={false} />}
          current={you}
          lead={<Avatar name={name} />}
          title={you ? people('you', { name }) : name}
          detail={pick === null ? t('noPick') : t('picked', pick)}
          value={
            finished ? format.number(earned?.points ?? 0, { signDisplay: 'exceptZero' }) : null
          }
        />
      ))}
    </List>
  );
}
