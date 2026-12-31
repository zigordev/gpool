import { getLocale, getTranslations } from 'next-intl/server';
import { type Meeting, titleOfMatch } from '../../../lib/match-titles.ts';

export async function matchTitle(meeting: Meeting): Promise<string> {
  const t = await getTranslations('match');
  return titleOfMatch(meeting, await getLocale(), {
    one: t('open'),
    both: t('bothOpen'),
    from: ({ from, place, of }) => t('origin', { from, place, of }),
  });
}
