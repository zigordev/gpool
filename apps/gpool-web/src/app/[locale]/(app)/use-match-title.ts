import { useLocale, useTranslations } from 'next-intl';
import { type Meeting, titleOfMatch } from '../../../lib/match-titles.ts';

export function useMatchTitle(): (meeting: Meeting) => string {
  const t = useTranslations('match');
  const locale = useLocale();
  return (meeting) =>
    titleOfMatch(meeting, locale, {
      one: t('open'),
      both: t('bothOpen'),
      from: ({ from, place, of }) => t('origin', { from, place, of }),
    });
}
