import { Tile, Tiles } from '@zigordev/ui';
import { useFormatter } from 'next-intl';
import type { Rules, Standing } from '../../../../../../../lib/pools.ts';
import page from '../../../../layout.module.css';
import { inOneLine, useCounts, useGames } from '../../../../rule-lines.ts';

export interface EarnedSoFarProps {
  readonly rules: Rules;
  readonly standing: Pick<Standing, 'matchScores' | 'bracket'>;
}

export function EarnedSoFar({ rules, standing }: EarnedSoFarProps) {
  const format = useFormatter();
  const games = useGames(rules);
  const counts = useCounts(rules);
  const [tiles, below] = games.length > 1 ? [games, counts] : [counts, []];
  const shown = (parts: typeof games) =>
    parts.map(({ title, of }) => ({ title, value: format.number(of(standing)) }));
  return (
    <>
      <Tiles layout="pairs">
        {shown(tiles).map(({ title, value }) => (
          <Tile key={title} label={title} value={value} />
        ))}
      </Tiles>
      {below.length === 0 ? null : <p className={page.hint}>{inOneLine(shown(below))}</p>}
    </>
  );
}
