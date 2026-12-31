import { createFormatter, createTranslator } from 'next-intl';
import type { Locale } from '../src/i18n/locales.ts';
import { timeZone } from '../src/i18n/locales.ts';
import { messagesOf } from '../src/i18n/messages.ts';

export function textsIn(locale: Locale) {
  return createTranslator({ locale, messages: messagesOf(locale), timeZone });
}

export function tabTitle(locale: Locale, ...names: readonly string[]): string {
  const t = textsIn(locale);
  return t('app.pageTitle', { page: names.join(' · '), product: t('app.name') });
}

type ShortLine = 'exactScoreInShort' | 'goalDifferenceInShort' | 'outcomeInShort';

export function rulesInShort(locale: Locale, points: Partial<Record<ShortLine, number>>): string {
  const t = textsIn(locale);
  const lines = Object.entries(points).map(([line, given]) =>
    t(`rules.${line as ShortLine}`, { points: given })
  );
  return t('rules.inShort', { list: createFormatter({ locale }).list(lines) });
}

export function asHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#x27;');
}
