import { getLocale } from 'next-intl/server';
import { getPathname } from '../i18n/navigation.ts';
import { getConfig } from './config.ts';
import { joinPath, type Pool } from './pools.ts';

export async function inviteLinkOf({ inviteCode }: Pick<Pool, 'inviteCode'>): Promise<string> {
  const path = getPathname({ href: joinPath(inviteCode), locale: await getLocale() });
  return new URL(path, getConfig().APP_URL).href;
}
