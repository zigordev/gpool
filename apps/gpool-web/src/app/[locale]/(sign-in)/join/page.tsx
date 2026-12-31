import { Alert, Avatar, LinkButton } from '@zigordev/ui';
import type { Metadata } from 'next';
import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { redirect } from '../../../../i18n/navigation.ts';
import { signedInUser } from '../../../../lib/auth.ts';
import { Link } from '../../../../lib/link.ts';
import { withNext } from '../../../../lib/paths.ts';
import { codeIn, type Invitation, joinPath, poolHome } from '../../../../lib/pools.ts';
import { invitationOf } from '../../../../lib/pools-api.ts';
import { titleOf } from '../../../../lib/seasons.ts';
import { LivePage } from '../../(app)/live-page.client.tsx';
import { RulesInShort } from '../../(app)/rules-in-short.tsx';
import { Frame } from '../frame.tsx';
import styles from './join.module.css';
import { JoinPool } from './join-pool.client.tsx';

export const dynamic = 'force-dynamic';

interface InvitedProps {
  readonly searchParams: Promise<{ readonly code?: string | readonly string[] }>;
}

async function codeOf({ searchParams }: InvitedProps): Promise<string> {
  const code = codeIn(String((await searchParams).code ?? ''));
  return code === '' ? redirect({ href: '/pools/join', locale: await getLocale() }) : code;
}

async function aboutPool({ season, memberCount }: Invitation): Promise<string> {
  const pools = await getTranslations('pools');
  return `${titleOf(season, await getLocale())} · ${pools('members', { count: memberCount })}`;
}

export async function generateMetadata(props: InvitedProps): Promise<Metadata> {
  const invitation = await invitationOf(await codeOf(props));
  const t = await getTranslations('invitation');
  return {
    title: t('pageTitle', { pool: invitation.name }),
    description: await aboutPool(invitation),
    robots: { index: false },
  };
}

async function waysToAccount(code: string, { name, joining, full }: Invitation) {
  const t = await getTranslations('invitation');
  const address = joinPath(code);
  const atOnce = joining === 'at_once';
  return (
    <>
      {full ? null : (
        <>
          <LinkButton size="lg" render={<Link href={withNext('/sign-up', address)} />}>
            {atOnce ? t('join', { pool: name }) : t('ask', { pool: name })}
          </LinkButton>
          <p className={styles.hint}>{atOnce ? t('accountFirst') : t('accountThenAdmin')}</p>
        </>
      )}
      <LinkButton
        variant="outline"
        tone="neutral"
        render={<Link href={withNext('/sign-in', address)} />}
      >
        {t('haveAccount')}
      </LinkButton>
    </>
  );
}

async function waysIn(code: string, invitation: Invitation, visitor: boolean) {
  const t = await getTranslations('invitation');
  const { name, joining, full, standing } = invitation;
  if (full || visitor) {
    return (
      <>
        {full ? <Alert tone="warning">{t('full')}</Alert> : null}
        {visitor ? await waysToAccount(code, invitation) : null}
      </>
    );
  }
  if (standing === 'asked' && joining === 'after_approval') {
    return <Alert tone="info">{t('asked')}</Alert>;
  }
  const atOnce = joining === 'at_once';
  return (
    <>
      <JoinPool code={code} pool={name} atOnce={atOnce} />
      {atOnce ? null : <p className={styles.hint}>{t('adminDecides')}</p>}
    </>
  );
}

export default async function Invited(props: InvitedProps) {
  const code = await codeOf(props);
  const invitation = await invitationOf(code);
  if (invitation.shortId !== null) {
    redirect({ href: poolHome(invitation.shortId), locale: await getLocale() });
  }
  const t = await getTranslations('invitation');
  const format = await getFormatter();
  const { name, admins, rules } = invitation;
  const runBy = t('runBy', { names: format.list(admins) });
  const user = await signedInUser();
  return (
    <Frame title={t('title')} foot={user === null ? null : t('signedInAs', { name: user.name })}>
      {user === null ? null : <LivePage />}
      <h2 className={styles.pool}>
        <Avatar name={name} shape="square" size="lg" />
        {name}
      </h2>
      <div className={styles.facts}>
        <p className={styles.hint}>{`${await aboutPool(invitation)} · ${runBy}`}</p>
        <p className={styles.hint}>
          <RulesInShort rules={rules} />
        </p>
      </div>
      <div className={styles.ways}>{await waysIn(code, invitation, user === null)}</div>
    </Frame>
  );
}
