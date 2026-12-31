import { Tile, Tiles } from '@zigordev/ui';
import { useFormatter } from 'next-intl';
import type { Rules, Standing } from '../../../../../../../lib/pools.ts';
import { useMatchScoreLines } from '../../../../rule-lines.ts';

export interface MatchScoresProps extends Pick<Standing, 'matchScores'> {
  readonly rules: Rules;
}

export function MatchScores({ rules, matchScores }: MatchScoresProps) {
  const format = useFormatter();
  return (
    <Tiles layout="pairs">
      {useMatchScoreLines(rules).map(({ line, counted }) => (
        <Tile key={line} label={counted} value={format.number(matchScores[line])} />
      ))}
    </Tiles>
  );
}
