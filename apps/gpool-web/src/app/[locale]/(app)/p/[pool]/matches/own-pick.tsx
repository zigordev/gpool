import { Card, LinkButton, Pill } from '@zigordev/ui';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '../../../../../../lib/link.ts';
import { titleOfMatch } from '../../../../../../lib/match-titles.ts';
import type { NamedMoment } from '../../../../../../lib/moment-names.ts';
import { stateOf } from '../../../../../../lib/pool-matches.ts';
import type { PoolMatch } from '../../../../../../lib/pools.ts';
import page from '../../../layout.module.css';
import { useRuleTitle } from '../../../rule-lines.ts';
import { Points } from './pool-match.tsx';

export interface OwnPickProps {
  readonly match: PoolMatch;
  readonly lock: NamedMoment;
  readonly picksPath: string;
}

export function OwnPick({ match, lock, picksPath }: OwnPickProps) {
  const t = useTranslations('matches');
  const words = useTranslations('match');
  const picks = useTranslations('picks');
  const locale = useLocale();
  const ruleTitle = useRuleTitle();
  const { pick, earned } = match;
  const { near, day, time } = lock;

  function toPicks() {
    const title = titleOfMatch(match, locale, { one: words('open'), both: words('bothOpen') });
    return (
      <LinkButton
        render={<Link href={picksPath} />}
        variant={pick === null ? 'solid' : 'soft'}
        size="sm"
        aria-label={
          pick === null ? t('pickMatch', { match: title }) : t('changeMatch', { match: title })
        }
      >
        {pick === null ? t('pick') : t('change')}
      </LinkButton>
    );
  }

  switch (stateOf(match, match.asOf)) {
    case 'waiting':
      return <p className={page.hint}>{t('teamsFirst', { near, day, time })}</p>;
    case 'open':
      return (
        <Card title={pick === null ? t('noPick') : words('score', pick)} end={toPicks()}>
          {pick === null
            ? t('pickUntil', { near, day, time })
            : t('changeUntil', { near, day, time })}
        </Card>
      );
    case 'locked':
      return (
        <Card
          title={pick === null ? t('noPick') : words('score', pick)}
          end={<Pill tone="neutral">{picks('locked')}</Pill>}
        />
      );
    case 'finished':
      return (
        <Card
          title={pick === null ? t('noPick') : words('score', pick)}
          end={<Points points={earned?.points ?? 0} />}
        >
          {earned === null ? null : ruleTitle(earned.rule)}
        </Card>
      );
  }
}
