import { useTranslations } from 'next-intl';
import type { Rules } from '../../lib/pools.ts';

export interface RuleLine {
  readonly points: number;
  readonly title: string;
  readonly example: string;
  readonly inShort: string;
}

export function useMatchScoreLines({ matchScores }: Rules): RuleLine[] {
  const t = useTranslations('rules');
  const { exactScore, goalDifference, outcome } = matchScores;
  const lines: RuleLine[] = [
    {
      points: exactScore,
      title: t('exactScore'),
      example: t('exactScoreExample'),
      inShort: t('exactScoreInShort', { points: exactScore }),
    },
    {
      points: goalDifference,
      title: t('goalDifference'),
      example: t('goalDifferenceExample'),
      inShort: t('goalDifferenceInShort', { points: goalDifference }),
    },
    {
      points: outcome,
      title: t('outcome'),
      example: t('outcomeExample'),
      inShort: t('outcomeInShort', { points: outcome }),
    },
  ];
  return lines.filter(({ points }) => points > 0);
}
