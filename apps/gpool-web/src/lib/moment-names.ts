import { getFormatter, getLocale, getTimeZone, getTranslations } from 'next-intl/server';
import { dayFormat, dayWithYear, timeFormat } from './kick-offs.ts';
import { dayOf, type NearDay } from './match-days.ts';

export interface NamedMoment {
  readonly near: NearDay | 'other';
  readonly day: string;
  readonly time: string;
  readonly title: string;
}

export async function momentNames(asOf: string): Promise<(moment: string) => NamedMoment> {
  const locale = await getLocale();
  const timeZone = await getTimeZone();
  const format = await getFormatter();
  const t = await getTranslations('days');
  const titles = { yesterday: t('yesterday'), today: t('today'), tomorrow: t('tomorrow') };
  return (moment) => {
    const { near, thisYear } = dayOf(moment, { asOf, timeZone });
    const at = new Date(moment);
    const day = format.dateTime(at, thisYear ? dayFormat : dayWithYear);
    return {
      near: near ?? 'other',
      day,
      time: format.dateTime(at, timeFormat),
      title: near === null ? day.charAt(0).toLocaleUpperCase(locale) + day.slice(1) : titles[near],
    };
  };
}
