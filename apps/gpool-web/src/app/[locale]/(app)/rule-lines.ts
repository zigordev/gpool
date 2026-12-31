import { useTranslations } from 'next-intl';
import type { Earned, RuleSet, Rules } from '../../../lib/pools.ts';

export type MatchScoreLine = keyof Rules['matchScores'];

export const matchScoreLines = [
  'exactScore',
  'goalDifference',
  'outcome',
] as const satisfies readonly MatchScoreLine[];

export interface RuleLine {
  readonly line: MatchScoreLine;
  readonly points: number;
  readonly title: string;
  readonly counted: string;
  readonly example: string;
  readonly inShort: string;
}

export function useLineTitles(): Record<MatchScoreLine, string> {
  const t = useTranslations('rules');
  return {
    exactScore: t('exactScore'),
    goalDifference: t('goalDifference'),
    outcome: t('outcome'),
  };
}

export function useMatchScoreLines({ matchScores }: Rules): RuleLine[] {
  const t = useTranslations('rules');
  const titles = useLineTitles();
  const { exactScore, goalDifference, outcome } = matchScores;
  const lines: RuleLine[] = [
    {
      line: 'exactScore',
      points: exactScore,
      title: titles.exactScore,
      counted: t('exactScores'),
      example: t('exactScoreExample'),
      inShort: t('exactScoreInShort', { points: exactScore }),
    },
    {
      line: 'goalDifference',
      points: goalDifference,
      title: titles.goalDifference,
      counted: t('goalDifferences'),
      example: t('goalDifferenceExample'),
      inShort: t('goalDifferenceInShort', { points: goalDifference }),
    },
    {
      line: 'outcome',
      points: outcome,
      title: titles.outcome,
      counted: t('outcomes'),
      example: t('outcomeExample'),
      inShort: t('outcomeInShort', { points: outcome }),
    },
  ];
  return lines.filter(({ points }) => points > 0);
}

export function useRuleTitle(): (rule: Earned['rule']) => string {
  const { exactScore, goalDifference, outcome } = useLineTitles();
  const titles: Record<Earned['rule'], string> = {
    exact_score: exactScore,
    goal_difference: goalDifference,
    outcome,
  };
  return (rule) => titles[rule];
}

export function useRuleSetName(): (ruleSet: RuleSet['id']) => string {
  const t = useTranslations('rules');
  const names: Record<RuleSet['id'], string> = {
    classic: t('classic'),
    simple: t('simple'),
    four_three_two: t('fourThreeTwo'),
  };
  return (ruleSet) => names[ruleSet];
}
