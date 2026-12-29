import { ActivityItem, ActivityList } from '@zigordev/ui';
import { type DateTimeFormatOptions, useFormatter, useTimeZone, useTranslations } from 'next-intl';
import { timeZone as withoutZone } from '../../../../i18n/locales.ts';
import { wallClockOf } from '../../../../lib/kick-offs.ts';
import type { PoolChange } from '../../../../lib/pools.ts';

const momentFormat = {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
} as const satisfies DateTimeFormatOptions;

const momentWithYear = {
  ...momentFormat,
  year: 'numeric',
} as const satisfies DateTimeFormatOptions;

export interface ChangeListProps {
  readonly changes: readonly PoolChange[];
}

export function ChangeList({ changes }: ChangeListProps) {
  const t = useTranslations('history');
  const format = useFormatter();
  const zone = useTimeZone() ?? withoutZone;
  const yearOf = (moment: string | number) => wallClockOf(moment, zone).slice(0, 4);
  const thisYear = yearOf(Date.now());

  function textOf({ kind, by }: PoolChange): string {
    switch (kind) {
      case 'pool_made':
        return by === null ? t('poolMadeBySomeone') : t('poolMade', { name: by });
    }
  }

  return (
    <ActivityList>
      {changes.map((change) => (
        <ActivityItem
          key={change.id}
          dateTime={change.createdAt}
          time={format.dateTime(
            new Date(change.createdAt),
            yearOf(change.createdAt) === thisYear ? momentFormat : momentWithYear
          )}
        >
          {textOf(change)}
        </ActivityItem>
      ))}
    </ActivityList>
  );
}
