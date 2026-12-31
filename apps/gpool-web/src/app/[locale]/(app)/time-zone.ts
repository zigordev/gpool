'use server';

import { cookies } from 'next/headers';
import { isTimeZone, timeZoneCookie } from '../../../lib/time-zone.ts';

const aYear = 60 * 60 * 24 * 365;

export async function setTimeZone(timeZone: unknown): Promise<void> {
  if (isTimeZone(timeZone)) {
    (await cookies()).set(timeZoneCookie, timeZone, {
      path: '/',
      maxAge: aYear,
      sameSite: 'lax',
      httpOnly: true,
    });
  }
}
