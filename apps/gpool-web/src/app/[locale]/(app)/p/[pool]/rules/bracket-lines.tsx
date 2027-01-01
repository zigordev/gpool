import { List, ListRow } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import type { BracketPoints, PoolRound } from '../../../../../../lib/pools.ts';
import { useLastRules, useReachedRules } from '../../../rule-lines.ts';

export interface BracketLinesProps {
  readonly points: BracketPoints;
  readonly rounds: readonly Pick<PoolRound, 'kind'>[];
}

export function BracketLines({ points, rounds }: BracketLinesProps) {
  const t = useTranslations('rules');
  const played = new Set(rounds.map(({ kind }) => kind));

  function reachedAt({ exactMatch, rightRound }: BracketPoints['roundOf16']): string {
    if (rightRound === 0) {
      return t('onlyRightMatch');
    }
    return exactMatch > rightRound ? t('matchThenRound', { points: rightRound }) : t('anyMatch');
  }

  const reached = useReachedRules().map(({ kind, round, title }) => {
    const { exactMatch, rightRound } = points[round];
    const most = Math.max(exactMatch, rightRound);
    return { kind, title, given: most, detail: reachedAt(points[round]) };
  });
  const last = useLastRules().map(({ of, ...rule }) => ({ ...rule, given: of(points) }));
  return (
    <List>
      {[...reached, ...last]
        .filter(({ kind, given }) => given > 0 && played.has(kind))
        .map(({ title, detail, given }) => (
          <ListRow
            key={title}
            title={title}
            detail={detail}
            value={t('points', { points: given })}
          />
        ))}
    </List>
  );
}
