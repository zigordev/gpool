import { type DateTimeFormatOptions, useFormatter, useTimeZone } from 'next-intl';
import { timeZone as withoutZone } from '../../../../../i18n/locales.ts';
import { wallClockOf } from '../../../../../lib/kick-offs.ts';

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

const dayFormat = {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
} as const satisfies DateTimeFormatOptions;

export interface Moments {
  readonly momentOf: (time: string) => string;
  readonly dayOf: (time: string) => string;
}

export function useMoments(): Moments {
  const format = useFormatter();
  const zone = useTimeZone() ?? withoutZone;
  const yearOf = (time: string | number) => wallClockOf(time, zone).slice(0, 4);
  const thisYear = yearOf(Date.now());
  return {
    momentOf: (time) =>
      format.dateTime(new Date(time), yearOf(time) === thisYear ? momentFormat : momentWithYear),
    dayOf: (time) => format.dateTime(new Date(time), dayFormat),
  };
}
