import { cookies } from 'next/headers';
import { getRequestConfig } from 'next-intl/server';
import { timeZoneCookie, timeZoneFrom } from '../lib/time-zone.ts';
import { defaultLocale, isLocale } from './locales.ts';
import { messagesOf } from './messages.ts';

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = isLocale(requested) ? requested : defaultLocale;
  const timeZone = timeZoneFrom((await cookies()).get(timeZoneCookie)?.value);
  return { locale, messages: messagesOf(locale), timeZone };
});
