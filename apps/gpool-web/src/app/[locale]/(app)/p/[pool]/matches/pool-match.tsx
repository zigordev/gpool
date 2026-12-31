import { Pill } from '@zigordev/ui';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { hasStarted } from '../../../../../../lib/pool-matches.ts';
import type { PickedMatch } from '../../../../../../lib/pools.ts';
import { finalScoreOf } from '../../../../../../lib/results.ts';
import { useMatchEnding } from '../../../match-endings.ts';
import { useMatchTitle } from '../../../use-match-title.ts';
import styles from './matches.module.css';

export interface MatchTitleProps {
  readonly match: PickedMatch;
}

export function MatchTitle({ match }: MatchTitleProps) {
  const t = useTranslations('match');
  const titleOf = useMatchTitle();
  const locale = useLocale();
  const { homeTeam, awayTeam, result } = match;
  if (homeTeam === null || awayTeam === null || result === null) {
    return titleOf(match);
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
  const words = useTranslations('match');
  const endingOf = useMatchEnding();
  const { number, result } = match;
  const started = hasStarted(match, asOf) ? t('started') : null;
  return [
    moment,
    number === null ? null : words('number', { number }),
    result === null ? started : t('finished'),
    result === null ? null : endingOf(result),
  ]
    .filter((part) => part !== null)
    .join(' · ');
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
