import { useFormatter, useTranslations } from 'next-intl';
import type { Rules } from '../../../lib/pools.ts';
import { useMatchScoreLines } from './rule-lines.ts';

export interface RulesInShortProps {
  readonly rules: Rules;
}

export function RulesInShort({ rules }: RulesInShortProps) {
  const t = useTranslations('rules');
  const format = useFormatter();
  const lines = useMatchScoreLines(rules);
  return t('inShort', { list: format.list(lines.map(({ inShort }) => inShort)) });
}
