import { Card, Icon, List, ListRow, Pill } from '@zigordev/ui';
import { useFormatter, useTranslations } from 'next-intl';
import { Link } from '../../../../../../../lib/link.ts';
import type { NamedMoment } from '../../../../../../../lib/moment-names.ts';
import { hasStarted, stateOf } from '../../../../../../../lib/pool-matches.ts';
import {
  type PickedMatch,
  type PoolRoundDetail,
  poolMatchPath,
} from '../../../../../../../lib/pools.ts';
import { useRuleTitle } from '../../../../rule-lines.ts';
import { BracketRow } from '../../bracket-row.tsx';
import { MatchTitle } from '../../matches/pool-match.tsx';

export interface MemberPicksProps {
  readonly round: PoolRoundDetail;
  readonly you: boolean;
  readonly shortId: string;
  readonly nameOf: (moment: string) => NamedMoment;
}

export function MemberPicks(props: MemberPicksProps) {
  const { round, you, shortId, nameOf } = props;
  const { matches, bracket, asOf } = round;
  const t = useTranslations('standings');
  const words = useTranslations('matches');
  const picks = useTranslations('picks');
  const format = useFormatter();
  const ruleTitle = useRuleTitle();

  function pickOf({ pick }: PickedMatch): string {
    if (pick === null) {
      return words('noPick');
    }
    const { home, away } = pick;
    return you ? words('yourPick', { home, away }) : words('picked', { home, away });
  }

  function hiddenUntil(moment: string): string {
    const { near, day, time } = nameOf(moment);
    return t('hidden', { near, day, time });
  }

  function partsOf(match: PickedMatch) {
    const { earned, kickOff, locksAt } = match;
    const start = nameOf(kickOff);
    const moment = `${start.title}, ${start.time}`;
    switch (stateOf(match, asOf)) {
      case 'finished':
        return {
          detail: [pickOf(match), ...(earned === null ? [] : [ruleTitle(earned.rule)])],
          value: format.number(earned?.points ?? 0, { signDisplay: 'exceptZero' }),
        };
      case 'locked':
        return {
          detail: [pickOf(match), hasStarted(match, asOf) ? words('started') : moment],
          end: <Pill tone="neutral">{picks('locked')}</Pill>,
        };
      case 'open':
        return you
          ? { detail: [pickOf(match), moment] }
          : { detail: [hiddenUntil(locksAt)], end: <Icon name="lock" /> };
      case 'waiting':
        return { detail: [moment] };
    }
  }

  return (
    <Card>
      <List>
        {bracket.length === 0 ? null : <BracketRow round={round} />}
        {matches.map((match) => {
          const { detail, ...ending } = partsOf(match);
          return (
            <ListRow
              key={match.id}
              render={<Link href={poolMatchPath(shortId, match.id)} prefetch={false} />}
              title={<MatchTitle match={match} />}
              detail={detail.join(' · ')}
              {...ending}
            />
          );
        })}
      </List>
    </Card>
  );
}
