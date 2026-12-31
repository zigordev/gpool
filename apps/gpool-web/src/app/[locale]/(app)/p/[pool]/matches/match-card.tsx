import { Card, LinkButton, Pill } from '@zigordev/ui';
import { useFormatter, useTranslations } from 'next-intl';
import { timeFormat } from '../../../../../../lib/kick-offs.ts';
import { Link } from '../../../../../../lib/link.ts';
import { stateOf } from '../../../../../../lib/pool-matches.ts';
import { type PickedMatch, poolMatchPath } from '../../../../../../lib/pools.ts';
import { useRuleTitle } from '../../../rule-lines.ts';
import { useMatchTitle } from '../../../use-match-title.ts';
import { MatchMoment, MatchTitle, Points } from './pool-match.tsx';

export interface MatchCardProps {
  readonly match: PickedMatch;
  readonly asOf: string;
  readonly shortId: string;
  readonly picksPath: string;
}

export function MatchCard({ match, asOf, shortId, picksPath }: MatchCardProps) {
  const t = useTranslations('matches');
  const picks = useTranslations('picks');
  const format = useFormatter();
  const titleOf = useMatchTitle();
  const ruleTitle = useRuleTitle();
  const { pick, earned } = match;
  const state = stateOf(match, asOf);
  const time = format.dateTime(new Date(match.kickOff), timeFormat);
  const yourPick =
    pick === null ? t('noPick') : t('yourPick', { home: pick.home, away: pick.away });

  function ending() {
    switch (state) {
      case 'finished':
        return <Points points={earned?.points ?? 0} />;
      case 'locked':
        return <Pill tone="neutral">{picks('locked')}</Pill>;
      case 'open':
        return pick === null ? toPick() : <Pill>{yourPick}</Pill>;
      case 'waiting':
        return null;
    }
  }

  function toPick() {
    return (
      <LinkButton
        render={<Link href={picksPath} />}
        variant="soft"
        size="sm"
        aria-label={t('pickMatch', { match: titleOf(match) })}
      >
        {t('pick')}
      </LinkButton>
    );
  }

  return (
    <Card
      label={<MatchMoment match={match} moment={time} asOf={asOf} />}
      title={
        <Link href={poolMatchPath(shortId, match.id)} prefetch={false}>
          <MatchTitle match={match} />
        </Link>
      }
      end={ending()}
    >
      {state === 'finished' || state === 'locked'
        ? [yourPick, ...(earned === null ? [] : [ruleTitle(earned.rule)])].join(' · ')
        : null}
    </Card>
  );
}
