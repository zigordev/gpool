import { useTranslations } from 'next-intl';
import type { Earned, Rules } from '../../lib/pools.ts';

export interface RuleLine {
  readonly line: keyof Rules['matchScores'];
  readonly points: number;
  readonly title: string;
  readonly counted: string;
  readonly example: string;
  readonly inShort: string;
}

export function useMatchScoreLines({ matchScores }: Rules): RuleLine[] {
  const t = useTranslations('rules');
  const { exactScore, goalDifference, outcome } = matchScores;
  const lines: RuleLine[] = [
    {
      line: 'exactScore',
      points: exactScore,
      title: t('exactScore'),
      counted: t('exactScores'),
      example: t('exactScoreExample'),
      inShort: t('exactScoreInShort', { points: exactScore }),
    },
    {
      line: 'goalDifference',
      points: goalDifference,
      title: t('goalDifference'),
      counted: t('goalDifferences'),
      example: t('goalDifferenceExample'),
      inShort: t('goalDifferenceInShort', { points: goalDifference }),
    },
    {
      line: 'outcome',
      points: outcome,
      title: t('outcome'),
      counted: t('outcomes'),
      example: t('outcomeExample'),
      inShort: t('outcomeInShort', { points: outcome }),
    },
  ];
  return lines.filter(({ points }) => points > 0);
}

export function useRuleTitle(): (rule: Earned['rule']) => string {
  const t = useTranslations('rules');
  const titles: Record<Earned['rule'], string> = {
    exact_score: t('exactScore'),
    goal_difference: t('goalDifference'),
    outcome: t('outcome'),
  };
  return (rule) => titles[rule];
}
