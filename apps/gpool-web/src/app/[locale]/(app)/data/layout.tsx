import type { ReactNode } from 'react';
import { OwnTimeZone } from '../own-time-zone.client.tsx';

export default function DataLayout({ children }: { readonly children: ReactNode }) {
  return (
    <>
      <OwnTimeZone />
      {children}
    </>
  );
}
