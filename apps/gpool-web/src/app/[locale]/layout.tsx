import '@fontsource-variable/mona-sans/wdth.css';
import '@fontsource-variable/jetbrains-mono';
import '@zigordev/ui/ui.css';
import { AppShell, LinkButton, sideNavCookie, sideNavOpen, TopBar } from '@zigordev/ui';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTimeZone, getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { isLocale } from '../../i18n/locales.ts';
import { signedInUser } from '../../lib/auth.ts';
import { environmentOf, getConfig } from '../../lib/config.ts';
import { signedInKeeper } from '../../lib/keeper.ts';
import { Link } from '../../lib/link.ts';
import { modeCookie, modeFrom } from '../../lib/mode.ts';
import { signedInPools } from '../../lib/pools-api.ts';
import { titleOf } from '../../lib/seasons.ts';
import { Account } from './account-menu.client.tsx';
import { Languages } from './language-selector.client.tsx';
import styles from './layout.module.css';
import { Navigation } from './navigation.client.tsx';
import { PoolSwitcher } from './pool-switcher.client.tsx';
import { Providers } from './providers.tsx';
import { Rum } from './rum.client.tsx';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app');
  return { title: t('name') };
}

export interface LocaleLayoutProps {
  readonly children: ReactNode;
  readonly params: Promise<{ readonly locale: string }>;
}

export default async function LocaleLayout({ children, params }: LocaleLayoutProps) {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }
  await connection();
  const messages = await getMessages();
  const timeZone = await getTimeZone();
  const app = await getTranslations('app');
  const language = await getTranslations('language');
  const home = await getTranslations('home');
  const accountMenu = await getTranslations('accountMenu');
  const account = await getTranslations('account');
  const jar = await cookies();
  const mode = modeFrom(jar.get(modeCookie)?.value);
  const user = await signedInUser();
  const [keeper, pools] = await Promise.all([user !== null && signedInKeeper(), signedInPools()]);
  const inPools = pools.length > 0;
  const languages = { en: language('en'), es: language('es') };
  const config = getConfig();
  return (
    <html lang={locale} data-product="gpool" data-mode={mode}>
      <body>
        <NextIntlClientProvider locale={locale} messages={messages} timeZone={timeZone}>
          {config.RUM_URL === undefined ? null : (
            <Rum
              url={config.RUM_URL}
              app={config.OTEL_SERVICE_NAME}
              version={config.OTEL_SERVICE_VERSION}
              environment={environmentOf(config.OTEL_RESOURCE_ATTRIBUTES)}
            />
          )}
          <AppShell
            skipLinkLabel={app('skipToContent')}
            topBar={
              <TopBar
                className={styles.bar}
                start={
                  <>
                    <LinkButton
                      render={<Link href="/" />}
                      variant="ghost"
                      tone="neutral"
                      aria-label={app('home')}
                    >
                      <img className={styles.logo} src="/icon.svg" alt="" width={24} height={24} />
                      <span className={inPools ? styles.notOnPhones : undefined}>
                        {app('name')}
                      </span>
                    </LinkButton>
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
                    <Languages locale={locale} label={language('label')} names={languages} />
                    {user === null ? (
                      <LinkButton render={<Link href="/sign-in" />} variant="ghost" size="sm">
                        {home('signIn')}
                      </LinkButton>
                    ) : (
                      <Account
                        name={user.name}
                        email={user.email}
                        mode={mode}
                        keeper={keeper}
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
              <Providers>{children}</Providers>
            </div>
          </AppShell>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
