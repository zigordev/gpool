import { useTranslations } from 'next-intl';
import type {
  BracketPoints,
  Earned,
  PoolRound,
  RuleSet,
  Rules,
  Standing,
} from '../../../lib/pools.ts';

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

type RoundKind = PoolRound['kind'];
type ReachedRound = 'roundOf32' | 'roundOf16' | 'quarterFinals' | 'semiFinals';

export interface BracketRule {
  readonly kind: RoundKind;
  readonly title: string;
  readonly detail?: string;
  readonly of: (points: BracketPoints) => number;
  readonly change: (points: BracketPoints, given: number) => BracketPoints;
}

export interface ReachedRule {
  readonly kind: RoundKind;
  readonly round: ReachedRound;
  readonly title: string;
}

export function useReachedRules(): ReachedRule[] {
  const t = useTranslations('rounds');
  return [
    { kind: 'round_of_32', round: 'roundOf32', title: t('roundOf32') },
    { kind: 'round_of_16', round: 'roundOf16', title: t('roundOf16') },
    { kind: 'quarter_finals', round: 'quarterFinals', title: t('quarterFinals') },
    { kind: 'semi_finals', round: 'semiFinals', title: t('semiFinals') },
  ];
}

export function useLastRules(): (BracketRule & { readonly detail: string })[] {
  const t = useTranslations('rules');
  const rounds = useTranslations('rounds');
  const bracket = useTranslations('bracket');
  return [
    {
      kind: 'final',
      title: rounds('final'),
      detail: t('eachFinalist'),
      of: ({ final }) => final,
      change: (points, final) => ({ ...points, final }),
    },
    {
      kind: 'final',
      title: bracket('champion'),
      detail: t('onTop'),
      of: ({ champion }) => champion,
      change: (points, champion) => ({ ...points, champion }),
    },
    {
      kind: 'third_place',
      title: rounds('thirdPlace'),
      detail: t('thirdWinner'),
      of: ({ thirdPlace }) => thirdPlace,
      change: (points, thirdPlace) => ({ ...points, thirdPlace }),
    },
  ];
}

export function useBracketRules(): BracketRule[] {
  const t = useTranslations('rules');
  const reached = useReachedRules().flatMap(({ kind, round, title }): BracketRule[] => [
    {
      kind,
      title: t('rightMatch', { round: title }),
      of: (points) => points[round].exactMatch,
      change: (points, exactMatch) => ({ ...points, [round]: { ...points[round], exactMatch } }),
    },
    {
      kind,
      title: t('rightRound', { round: title }),
      of: (points) => points[round].rightRound,
      change: (points, rightRound) => ({ ...points, [round]: { ...points[round], rightRound } }),
    },
  ]);
  return [...reached, ...useLastRules()];
}

export interface StandingPart {
  readonly title: string;
  readonly of: (standing: Pick<Standing, 'matchScores' | 'bracket'>) => number;
}

export function useGames({ bracket }: Rules): StandingPart[] {
  const t = useTranslations('rules');
  const tree = useTranslations('bracket');
  return [
    { title: t('matchScores'), of: ({ matchScores }) => matchScores.points },
    ...(bracket === undefined
      ? []
      : [
          {
            title: tree('title'),
            of: (standing: Pick<Standing, 'bracket'>) => standing.bracket?.points ?? 0,
          },
        ]),
  ];
}

export function useCounts(rules: Rules): StandingPart[] {
  return useMatchScoreLines(rules).map(({ line, counted }) => ({
    title: counted,
    of: ({ matchScores }) => matchScores[line],
  }));
}

export interface ShownPart {
  readonly title: string;
  readonly value: string;
}

export function inOneLine(parts: readonly ShownPart[]): string {
  return parts.map(({ title, value }) => `${title}:\u00A0${value}`).join(' · ');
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
