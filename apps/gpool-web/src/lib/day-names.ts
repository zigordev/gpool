import { getFormatter, getLocale, getTimeZone, getTranslations } from 'next-intl/server';
import { dayFormat, dayWithYear } from './kick-offs.ts';
import { type Day, dayOf } from './match-days.ts';

export interface NamedDay extends Pick<Day, 'near'> {
  readonly date: string;
  readonly title: string;
}

export async function dayNames(asOf: string): Promise<(moment: string) => NamedDay> {
  const locale = await getLocale();
  const timeZone = await getTimeZone();
  const format = await getFormatter();
  const t = await getTranslations('days');
  const titles = { yesterday: t('yesterday'), today: t('today'), tomorrow: t('tomorrow') };
  return (moment) => {
    const { near, thisYear } = dayOf(moment, { asOf, timeZone });
    const date = format.dateTime(new Date(moment), thisYear ? dayFormat : dayWithYear);
    const title = date.charAt(0).toLocaleUpperCase(locale) + date.slice(1);
    return { near, date, title: near === null ? title : titles[near] };
  };
}
