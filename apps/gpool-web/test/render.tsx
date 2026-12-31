import { NextIntlClientProvider } from 'next-intl';
import { act, type ReactNode } from 'react';
import { createRoot, hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { Providers } from '../src/app/[locale]/(app)/providers.tsx';
import { type Locale, timeZone } from '../src/i18n/locales.ts';
import { messagesOf } from '../src/i18n/messages.ts';

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);

let mounted: { readonly root: Root; readonly container: HTMLElement }[] = [];

function inApp(node: ReactNode, locale: Locale): ReactNode {
  return (
    <NextIntlClientProvider locale={locale} messages={messagesOf(locale)} timeZone={timeZone}>
      <Providers>{node}</Providers>
    </NextIntlClientProvider>
  );
}

export async function render(node: ReactNode, locale: Locale = 'en'): Promise<HTMLElement> {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => root.render(inApp(node, locale)));
  mounted.push({ root, container });
  return container;
}

export async function renderAfter(early: () => void, node: ReactNode): Promise<void> {
  const container = document.createElement('div');
  container.innerHTML = renderToString(inApp(node, 'en'));
  document.body.append(container);
  early();
  const root = await act(async () => hydrateRoot(container, inApp(node, 'en')));
  mounted.push({ root, container });
}

export function cleanup(): void {
  for (const { root, container } of mounted) {
    act(() => root.unmount());
    container.remove();
  }
  mounted = [];
}
