import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { timeZone } from '../src/i18n/locales.ts';
import { messagesOf } from '../src/i18n/messages.ts';
import { testLocale } from './locale.ts';

export const renderedAt = new Date('2026-12-30T10:00:00.000Z');

export function markupOf(node: ReactNode): string {
  const locale = testLocale.current;
  return renderToStaticMarkup(
    <NextIntlClientProvider
      locale={locale}
      messages={messagesOf(locale)}
      timeZone={timeZone}
      now={renderedAt}
    >
      {node}
    </NextIntlClientProvider>
  );
}

export function titleIn(html: string): string | undefined {
  return html.match(/<title>([^<]*)<\/title>/)?.[1];
}

export function linksIn(html: string): string[] {
  return [...html.matchAll(/<a [^>]*href="([^"]+)"/g)].map(([, href]) => href ?? '');
}
