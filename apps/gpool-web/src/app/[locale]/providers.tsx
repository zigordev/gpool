'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { type ReactNode, useState } from 'react';

export function Providers({ children }: { readonly children: ReactNode }) {
  const t = useTranslations('app');
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  );
  return (
    <QueryClientProvider client={client}>
      <ToastProvider label={t('notices')}>{children}</ToastProvider>
    </QueryClientProvider>
  );
}
