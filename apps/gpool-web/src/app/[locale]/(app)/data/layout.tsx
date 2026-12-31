import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { OwnTimeZone } from '../own-time-zone.client.tsx';

export const metadata: Metadata = { title: null };

export default function DataLayout({ children }: { readonly children: ReactNode }) {
  return (
    <>
      <OwnTimeZone />
      {children}
    </>
  );
}
