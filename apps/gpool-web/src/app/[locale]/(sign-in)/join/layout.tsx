import type { ReactNode } from 'react';
import { DrawnAt } from '../../(app)/drawn-at.client.tsx';
import { Providers } from '../../(app)/providers.tsx';

export default function InvitedLayout({ children }: { readonly children: ReactNode }) {
  const drawnAt = Date.now();
  return (
    <Providers>
      <DrawnAt time={drawnAt}>{children}</DrawnAt>
    </Providers>
  );
}
