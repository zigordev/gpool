import { List, ListRow } from '@zigordev/ui';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { kickOffFormat, kickOffWithYear } from '../../../lib/kick-offs.ts';
import { Link } from '../../../lib/link.ts';
import { type Meeting, titleOfMatch } from '../../../lib/match-titles.ts';
import { finalScoreOf } from '../../../lib/results.ts';
import type { Result } from '../../../lib/seasons.ts';

export interface ListedMatch extends Meeting {
  readonly id: string;
  readonly kickOff: string;
  readonly result?: Result | null;
}

export interface MatchListProps<Listed extends ListedMatch> {
  readonly matches: readonly Listed[];
  readonly withYear?: boolean;
  readonly hrefOf?: (match: Listed) => string;
  readonly endOf?: (match: Listed) => ReactNode;
}

export function MatchList<Listed extends ListedMatch>(props: MatchListProps<Listed>) {
  const { matches, withYear = false, hrefOf, endOf } = props;
  const t = useTranslations('match');
  const format = useFormatter();
  const locale = useLocale();
  const open = { one: t('open'), both: t('bothOpen') };

  function endingOfMatch({ result }: Listed): string | null {
    if (!result) {
      return null;
    }
    if (result.shootOut !== null) {
      return t('onPenalties', { home: result.shootOut.home, away: result.shootOut.away });
    }
    return result.afterExtraTime === null ? null : t('afterExtraTime');
  }

  function rowOf(match: Listed) {
    const kickOff = format.dateTime(
      new Date(match.kickOff),
      withYear ? kickOffWithYear : kickOffFormat
    );
    const score = match.result ? finalScoreOf(match.result) : null;
    const parts = {
      title: titleOfMatch(match, locale, open),
      detail: [kickOff, endingOfMatch(match)].filter((part) => part !== null).join(' · '),
      value: score === null ? null : t('score', { home: score.home, away: score.away }),
      end: endOf?.(match),
    };
    return hrefOf === undefined ? (
      <ListRow key={match.id} {...parts} />
    ) : (
      <ListRow key={match.id} {...parts} render={<Link href={hrefOf(match)} />} />
    );
  }

  return <List>{matches.map(rowOf)}</List>;
}
