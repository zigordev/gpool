import { Card, Icon, List, ListRow, Pill } from '@zigordev/ui';
import { useFormatter, useTranslations } from 'next-intl';
import type { NamedDay } from '../../../../../../../lib/day-names.ts';
import { timeFormat } from '../../../../../../../lib/kick-offs.ts';
import { Link } from '../../../../../../../lib/link.ts';
import { stateOf } from '../../../../../../../lib/pool-matches.ts';
import { type PickedMatch, poolMatchPath } from '../../../../../../../lib/pools.ts';
import { useRuleTitle } from '../../../../rule-lines.ts';
import { MatchTitle } from '../../matches/pool-match.tsx';

export interface MemberPicksProps {
  readonly matches: readonly PickedMatch[];
  readonly you: boolean;
  readonly shortId: string;
  readonly dayOf: (moment: string) => NamedDay;
}

export function MemberPicks({ matches, you, shortId, dayOf }: MemberPicksProps) {
  const t = useTranslations('standings');
  const words = useTranslations('matches');
  const picks = useTranslations('picks');
  const format = useFormatter();
  const ruleTitle = useRuleTitle();
  const timeOf = (moment: string) => format.dateTime(new Date(moment), timeFormat);

  function pickOf({ pick }: PickedMatch): string {
    if (pick === null) {
      return words('noPick');
    }
    const { home, away } = pick;
    return you ? words('yourPick', { home, away }) : words('picked', { home, away });
  }

  function hiddenUntil(moment: string): string {
    const { near, date } = dayOf(moment);
    return t('hidden', { near: near ?? 'other', day: date, time: timeOf(moment) });
  }

  function partsOf(match: PickedMatch) {
    const { earned, kickOff, locksAt } = match;
    const moment = `${dayOf(kickOff).title}, ${timeOf(kickOff)}`;
    switch (stateOf(match)) {
      case 'finished':
        return {
          detail: [pickOf(match), ...(earned === null ? [] : [ruleTitle(earned.rule)])],
          value: format.number(earned?.points ?? 0, { signDisplay: 'exceptZero' }),
        };
      case 'locked':
        return {
          detail: [pickOf(match), words('started')],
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
