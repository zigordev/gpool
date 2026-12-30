import { afterEach, vi } from 'vitest';
import { timeZone } from './src/i18n/locales.ts';
import { testLocale, testTimeZone } from './test/locale.ts';

vi.mock('next-intl/server', async () => {
  const { createFormatter, createTranslator } = await import('next-intl');
  const { messagesOf } = await import('./src/i18n/messages.ts');
  const translator = (namespace?: string) =>
    createTranslator({
      locale: testLocale.current,
      messages: messagesOf(testLocale.current),
      timeZone: testTimeZone.current,
      ...(namespace === undefined ? {} : { namespace }),
    } as Parameters<typeof createTranslator>[0]);
  return {
    getLocale: async () => testLocale.current,
    getMessages: async () => messagesOf(testLocale.current),
    getTranslations: async (namespace?: string) => translator(namespace),
    getTimeZone: async () => testTimeZone.current,
    getFormatter: async () =>
      createFormatter({ locale: testLocale.current, timeZone: testTimeZone.current }),
    getRequestConfig: <T>(make: T) => make,
  };
});

vi.mock('next/server', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  connection: async () => undefined,
}));

afterEach(() => {
  testLocale.current = 'en';
  testTimeZone.current = timeZone;
});
