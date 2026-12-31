import { Pill } from '@zigordev/ui';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { titleOfMatch } from '../../../../../../lib/match-titles.ts';
import { hasStarted } from '../../../../../../lib/pool-matches.ts';
import type { PickedMatch } from '../../../../../../lib/pools.ts';
import { finalScoreOf } from '../../../../../../lib/results.ts';
import { useMatchEnding } from '../../../match-endings.ts';
import styles from './matches.module.css';

export interface MatchTitleProps {
  readonly match: Pick<PickedMatch, 'homeTeam' | 'awayTeam' | 'result'>;
}

export function MatchTitle({ match }: MatchTitleProps) {
  const t = useTranslations('match');
  const locale = useLocale();
  const { homeTeam, awayTeam, result } = match;
  if (homeTeam === null || awayTeam === null || result === null) {
    return titleOfMatch(match, locale, { one: t('open'), both: t('bothOpen') });
  }
  const { home, away } = finalScoreOf(result);
  return (
    <>
      {homeTeam.names[locale]} <span className={styles.score}>{t('score', { home, away })}</span>{' '}
      {awayTeam.names[locale]}
    </>
  );
}

export interface MatchMomentProps {
  readonly match: PickedMatch;
  readonly moment: string;
  readonly asOf: string;
}

export function MatchMoment({ match, moment, asOf }: MatchMomentProps) {
  const t = useTranslations('matches');
  const endingOf = useMatchEnding();
  const { result } = match;
  if (result !== null) {
    const ending = endingOf(result);
    return [moment, t('finished'), ...(ending === null ? [] : [ending])].join(' · ');
  }
  return hasStarted(match, asOf) ? `${moment} · ${t('started')}` : moment;
}

export interface PointsProps {
  readonly points: number;
}

export function Points({ points }: PointsProps) {
  const format = useFormatter();
  return (
    <Pill tone={points > 0 ? 'success' : 'neutral'}>
      {format.number(points, { signDisplay: 'exceptZero' })}
    </Pill>
  );
}
