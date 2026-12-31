import { AppShell, sideNavCookie, sideNavOpen, TopBar } from '@zigordev/ui';
import { cookies } from 'next/headers';
import { getLocale, getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { signedInUser } from '../../../lib/auth.ts';
import { signedInKeeper } from '../../../lib/keeper.ts';
import { modeCookie, modeFrom } from '../../../lib/mode.ts';
import { signedInPools } from '../../../lib/pools-api.ts';
import { titleOf } from '../../../lib/seasons.ts';
import { HomeLink, LanguageChoice, SignInLink } from '../bar.tsx';
import { Account } from './account-menu.client.tsx';
import { DrawnAt } from './drawn-at.client.tsx';
import styles from './layout.module.css';
import { Navigation } from './navigation.client.tsx';
import { PoolSwitcher } from './pool-switcher.client.tsx';
import { Providers } from './providers.tsx';

export default async function AppLayout({ children }: { readonly children: ReactNode }) {
  const drawnAt = Date.now();
  const locale = await getLocale();
  const app = await getTranslations('app');
  const accountMenu = await getTranslations('accountMenu');
  const account = await getTranslations('account');
  const rounds = await getTranslations('rounds');
  const jar = await cookies();
  const mode = modeFrom(jar.get(modeCookie)?.value);
  const user = await signedInUser();
  const [keeper, pools] = await Promise.all([
    user === null ? undefined : signedInKeeper(),
    signedInPools(),
  ]);
  const missingResults = keeper?.missingResults ?? 0;
  const inPools = pools.length > 0;
  return (
    <AppShell
      skipLinkLabel={app('skipToContent')}
      topBar={
        <TopBar
          className={styles.bar}
          start={
            <>
              <HomeLink short={inPools} />
              {inPools ? (
                <PoolSwitcher
                  pools={pools.map(({ shortId, name, season, role, missingPicks }) => ({
                    shortId,
                    name,
                    competition: titleOf(season, locale),
                    admin: role === 'admin',
                    missingPicks,
                  }))}
                />
              ) : null}
            </>
          }
          end={
            <>
              <LanguageChoice />
              {user === null ? (
                <SignInLink />
              ) : (
                <Account
                  name={user.name}
                  email={user.email}
                  mode={mode}
                  keeper={keeper !== undefined}
                  badge={{
                    count: missingResults,
                    label: rounds('missingResults', { count: missingResults }),
                  }}
                  texts={{
                    label: accountMenu('label', { name: user.name }),
                    appearance: accountMenu('appearance'),
                    modes: {
                      system: accountMenu('system'),
                      light: accountMenu('light'),
                      dark: accountMenu('dark'),
                    },
                    data: accountMenu('data'),
                    settings: accountMenu('settings'),
                    signOut: account('signOut'),
                  }}
                />
              )}
            </>
          }
        />
      }
      nav={
        inPools ? (
          <Navigation
            ownPools={pools.map(({ shortId, requestCount, missingPicks }) => ({
              shortId,
              requestCount,
              missingPicks,
            }))}
            open={sideNavOpen(jar.get(sideNavCookie)?.value)}
          />
        ) : null
      }
    >
      <div className={styles.page}>
        <Providers>
          <DrawnAt time={drawnAt}>{children}</DrawnAt>
        </Providers>
      </div>
    </AppShell>
  );
}
