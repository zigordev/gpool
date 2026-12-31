import { Icon, LinkButton } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { Link } from '../../../../../lib/link.ts';
import type { PoolRound } from '../../../../../lib/pools.ts';
import type { RoundChoice } from '../../../../../lib/round-choice.ts';
import styles from './round-arrows.module.css';

export interface RoundArrowsProps extends Pick<RoundChoice, 'before' | 'after'> {
  readonly nameOf: (round: PoolRound) => string;
}

export function RoundArrows({ before, after, nameOf }: RoundArrowsProps) {
  const t = useTranslations('matches');
  if (before === undefined && after === undefined) {
    return null;
  }
  return (
    <nav className={styles.arrows} aria-label={t('rounds')}>
      {before === undefined ? null : (
        <LinkButton
          render={<Link href={before.path} rel="prev" />}
          variant="outline"
          tone="neutral"
          iconOnly
          aria-label={nameOf(before.round)}
        >
          <Icon name="chevron-left" />
        </LinkButton>
      )}
      {after === undefined ? null : (
        <LinkButton
          render={<Link href={after.path} rel="next" />}
          variant="outline"
          tone="neutral"
          iconOnly
          aria-label={nameOf(after.round)}
        >
          <Icon name="chevron-right" />
        </LinkButton>
      )}
    </nav>
  );
}
