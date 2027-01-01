import { Card, LinkButton, PageSection } from '@zigordev/ui';
import { countPicks } from 'gpool-bracket';
import { getLocale, getTranslations } from 'next-intl/server';
import {
  championIn,
  firstUnfinished,
  isReady,
  shownBracket,
} from '../../../../../../../lib/brackets.ts';
import { Link } from '../../../../../../../lib/link.ts';
import type { BracketPicks, Pool } from '../../../../../../../lib/pools.ts';
import { bracketPath } from '../../../../../../../lib/round-choice.ts';
import page from '../../../../layout.module.css';
import { bracketLockLine } from './lock-line.ts';

export async function bracketCard(
  pool: Pick<Pool, 'shortId' | 'picksLock'>,
  bracket: BracketPicks
) {
  if (!isReady(bracket)) {
    return null;
  }
  const t = await getTranslations('bracket');
  const { open, tree } = bracket;
  const shown = shownBracket(bracket);
  const { needed, missing } = countPicks(shown);
  const matches = await getTranslations('matches');
  const locale = await getLocale();
  const card = open
    ? {
        section: t('alsoOpen'),
        label: t('title'),
        title: t('count', { chosen: needed - missing, count: needed }),
        step: firstUnfinished(tree, shown),
        action: missing === 0 ? t('change') : t('fillIn'),
      }
    : {
        section: t('yours'),
        label: t('champion'),
        title: championIn(tree, shown)?.names[locale] ?? matches('noPick'),
        step: 1,
        action: t('see'),
      };
  return (
    <PageSection title={card.section} variant="label">
      <Card
        label={card.label}
        title={card.title}
        end={
          <LinkButton
            render={<Link href={bracketPath(pool.shortId, card.step)} />}
            variant="soft"
            size="sm"
          >
            {card.action}
          </LinkButton>
        }
      >
        <p className={page.hint}>{await bracketLockLine(pool, bracket)}</p>
      </Card>
    </PageSection>
  );
}
