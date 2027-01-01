import { ListRow } from '@zigordev/ui';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import type { PoolRoundDetail } from '../../../../../lib/pools.ts';

export interface BracketRowProps {
  readonly round: Pick<PoolRoundDetail, 'kind' | 'bracket'>;
}

export function BracketRow({ round: { kind, bracket } }: BracketRowProps) {
  const t = useTranslations('bracket');
  const locale = useLocale();
  const format = useFormatter();
  const teamsBy = (rule: (typeof bracket)[number]['rule']) =>
    bracket.filter((line) => line.rule === rule).map(({ team }) => team.names[locale]);
  const exact = teamsBy('exact_match');
  const near = teamsBy('right_round');
  const [champion] = teamsBy('champion');
  const [third] = teamsBy('third_place');
  const detail = [
    exact.length === 0
      ? []
      : kind === 'final'
        ? t('finalists', { teams: format.list(exact) })
        : t('rightMatches', { count: exact.length }),
    near.length === 0 ? [] : t('rightRounds', { count: near.length }),
    champion === undefined ? [] : t('championIs', { team: champion }),
    third === undefined ? [] : t('thirdIs', { team: third }),
  ].flat();
  const points = bracket.reduce((sum, line) => sum + line.points, 0);
  return (
    <ListRow
      title={t('title')}
      detail={detail.join(' · ')}
      value={format.number(points, { signDisplay: 'exceptZero' })}
    />
  );
}
