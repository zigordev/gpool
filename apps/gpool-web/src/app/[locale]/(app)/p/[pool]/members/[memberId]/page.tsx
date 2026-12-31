import { LinkButton, PageHeader } from '@zigordev/ui';
import { getLocale, getTranslations } from 'next-intl/server';
import { redirect } from '../../../../../../../i18n/navigation.ts';
import { Link } from '../../../../../../../lib/link.ts';
import { type Pool, type PoolMember, poolPath } from '../../../../../../../lib/pools.ts';
import { memberOf, requirePool } from '../../../../../../../lib/pools-api.ts';
import { standingPage } from '../../../../../../../lib/round-choice.ts';
import { crumbs } from '../../../../crumbs.tsx';
import { PoolTitle } from '../../pool-title.tsx';
import { Joined, LeaveLink } from '../people.tsx';
import { ManageMember, StopBeingAdmin } from './manage-member.client.tsx';

export const dynamic = 'force-dynamic';

interface MemberPageProps {
  readonly params: Promise<{ readonly pool: string; readonly memberId: string }>;
}

async function memberFor(pool: Pool, memberId: string): Promise<PoolMember> {
  const member = pool.role === 'admin' ? await memberOf(pool.id, memberId) : undefined;
  return (
    member ?? redirect({ href: poolPath(pool.shortId, '/members'), locale: await getLocale() })
  );
}

export default async function MemberPage({ params }: MemberPageProps) {
  const { pool: shortId, memberId } = await params;
  const pool = await requirePool(shortId, `/members/${encodeURIComponent(memberId)}`);
  const member = await memberFor(pool, memberId);
  const nav = await getTranslations('nav');
  const members = await getTranslations('members');
  const t = await getTranslations('member');
  const name = member.you ? members('you', { name: member.name }) : member.name;
  return (
    <>
      <PoolTitle pool={pool} names={[name, members('title')]} />
      <PageHeader
        breadcrumbs={
          await crumbs(
            [
              { href: poolPath(pool.shortId), label: nav('pool') },
              { href: poolPath(pool.shortId, '/members'), label: members('title') },
            ],
            name
          )
        }
        title={name}
        description={<Joined at={member.joinedAt} />}
        end={
          <LinkButton
            render={<Link href={poolPath(pool.shortId, standingPage(member.id).at)} />}
            variant="outline"
            tone="neutral"
            size="sm"
          >
            {t('picksAndPoints')}
          </LinkButton>
        }
      />
      {member.you ? (
        <>
          {pool.adminCount > 1 ? <StopBeingAdmin pool={pool} /> : <p>{t('onlyAdmin')}</p>}
          <LeaveLink />
        </>
      ) : (
        <ManageMember pool={pool} member={member} />
      )}
    </>
  );
}
