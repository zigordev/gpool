import type { DateTimeFormatOptions } from 'next-intl';

export const kickOffFormat = {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
} as const satisfies DateTimeFormatOptions;

export const kickOffWithYear = {
  ...kickOffFormat,
  year: 'numeric',
} as const satisfies DateTimeFormatOptions;

export const timeFormat = {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
} as const satisfies DateTimeFormatOptions;

export const latestWallClock = '9999-12-31T23:59';

export const dayFormat = {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
} as const satisfies DateTimeFormatOptions;

export const dayWithYear = {
  ...dayFormat,
  year: 'numeric',
} as const satisfies DateTimeFormatOptions;

export function wallClockOf(moment: string | number, timeZone: string): string {
  const clock = new Intl.DateTimeFormat('sv-SE', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
  return clock.format(new Date(moment)).replace(' ', 'T');
}

export function momentOf(wallClock: string, timeZone: string): string {
  const wanted = Date.parse(`${wallClock}Z`);
  let moment = wanted;
  for (let tries = 0; tries < 2; tries += 1) {
    moment += wanted - Date.parse(`${wallClockOf(moment, timeZone)}Z`);
  }
  return new Date(moment).toISOString();
}
