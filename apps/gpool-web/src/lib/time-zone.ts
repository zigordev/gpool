import { timeZone as withoutCookie } from '../i18n/locales.ts';

export const timeZoneCookie = 'gpool.time-zone';

const longestZone = 60;

export function isTimeZone(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > longestZone) {
    return false;
  }
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function timeZoneFrom(value: string | undefined): string {
  return isTimeZone(value) ? value : withoutCookie;
}

export function ownTimeZone(): string {
  return timeZoneFrom(new Intl.DateTimeFormat().resolvedOptions().timeZone);
}

export function zoneName(timeZone: string, locale: string): string {
  if (timeZone === withoutCookie) {
    return timeZone;
  }
  const parts = new Intl.DateTimeFormat(locale, {
    timeZone,
    timeZoneName: 'longGeneric',
  }).formatToParts();
  return parts.find(({ type }) => type === 'timeZoneName')?.value ?? timeZone;
}

export const offsets = [
  '-12:00',
  '-11:00',
  '-10:00',
  '-09:00',
  '-08:00',
  '-07:00',
  '-06:00',
  '-05:00',
  '-04:00',
  '-03:30',
  '-03:00',
  '-02:30',
  '-02:00',
  '-01:00',
  '+00:00',
  '+01:00',
  '+02:00',
  '+03:00',
  '+03:30',
  '+04:00',
  '+04:30',
  '+05:00',
  '+05:30',
  '+05:45',
  '+06:00',
  '+06:30',
  '+07:00',
  '+08:00',
  '+09:00',
  '+09:30',
  '+10:00',
  '+10:30',
  '+11:00',
  '+12:00',
  '+13:00',
  '+14:00',
] as const;

export type Offset = (typeof offsets)[number];

export function offsetName(offset: Offset): string {
  const [hours, minutes] = offset.slice(1).split(':').map(Number);
  if (hours === 0) {
    return 'UTC';
  }
  return `UTC${offset.startsWith('-') ? '−' : '+'}${hours}${minutes === 0 ? '' : `:${minutes}`}`;
}
