import { List, ListRow } from '@zigordev/ui';
import { useFormatter, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { kickOffFormat, kickOffWithYear } from '../../../../lib/kick-offs.ts';
import { Link } from '../../../../lib/link.ts';
import { type Meeting, originsOfTeams } from '../../../../lib/match-titles.ts';
import { finalScoreOf } from '../../../../lib/results.ts';
import type { Result } from '../../../../lib/seasons.ts';
import { useMatchEnding } from '../match-endings.ts';
import { useMatchTitle } from '../use-match-title.ts';

export interface ListedMatch extends Meeting {
  readonly id: string;
  readonly number: number | null;
  readonly kickOff: string;
  readonly result?: Result | null;
}

export interface MatchListProps<Listed extends ListedMatch> {
  readonly matches: readonly Listed[];
  readonly inFull?: boolean;
  readonly hrefOf?: (match: Listed) => string;
  readonly endOf?: (match: Listed) => ReactNode;
}

export function MatchList<Listed extends ListedMatch>(props: MatchListProps<Listed>) {
  const { matches, inFull = false, hrefOf, endOf } = props;
  const t = useTranslations('match');
  const format = useFormatter();
  const titleOf = useMatchTitle();
  const endingOf = useMatchEnding();

  function rowOf(match: Listed) {
    const { number, result } = match;
    const kickOff = format.dateTime(
      new Date(match.kickOff),
      inFull ? kickOffWithYear : kickOffFormat
    );
    const score = result ? finalScoreOf(result) : null;
    const details = [
      number === null ? null : t('number', { number }),
      kickOff,
      inFull ? originsOfTeams(match) : null,
      result ? endingOf(result) : null,
    ];
    const parts = {
      title: titleOf(match),
      detail: details.filter((part) => part !== null).join(' · '),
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
