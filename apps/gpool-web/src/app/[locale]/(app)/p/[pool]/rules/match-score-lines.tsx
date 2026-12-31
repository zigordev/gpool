import { List, ListRow } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import type { Rules } from '../../../../../../lib/pools.ts';
import { useMatchScoreLines } from '../../../rule-lines.ts';

export interface MatchScoreLinesProps {
  readonly rules: Rules;
}

export function MatchScoreLines({ rules }: MatchScoreLinesProps) {
  const t = useTranslations('rules');
  return (
    <List>
      {useMatchScoreLines(rules).map(({ points, title, example }) => (
        <ListRow key={title} title={title} detail={example} value={t('points', { points })} />
      ))}
    </List>
  );
}
