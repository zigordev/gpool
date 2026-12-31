import { Card, PageHeader } from '@zigordev/ui';
import { getTranslations } from 'next-intl/server';
import { inviteLinkOf } from '../../../../../../lib/invite-link.ts';
import { peopleIn, poolPath } from '../../../../../../lib/pools.ts';
import { everyMemberOf, requestsOf, requirePool } from '../../../../../../lib/pools-api.ts';
import forms from '../../../../forms.module.css';
import { crumbs } from '../../../crumbs.tsx';
import page from '../../../layout.module.css';
import { PoolTitle } from '../pool-title.tsx';
import { FullPool } from './full-pool.tsx';
import { HowPeopleJoin } from './how-people-join.client.tsx';
import { InviteLink } from './invite-link.client.tsx';
import { Askers, MemberList } from './people.tsx';

export const dynamic = 'force-dynamic';

interface MembersProps {
  readonly params: Promise<{ readonly pool: string }>;
}

export default async function Members({ params }: MembersProps) {
  const pool = await requirePool((await params).pool, '/members');
  const admin = pool.role === 'admin';
  const [members, requests] = await Promise.all([
    everyMemberOf(pool.id),
    admin ? requestsOf(pool.id) : [],
  ]);
  const nav = await getTranslations('nav');
  const t = await getTranslations('members');
  return (
    <>
      <PoolTitle pool={pool} names={[t('title')]} />
      <PageHeader
        breadcrumbs={
          await crumbs([{ href: poolPath(pool.shortId), label: nav('pool') }], t('title'))
        }
        title={t('title')}
      />
      <div className={page.columns}>
        <div className={page.column}>
          {admin && peopleIn(pool) >= pool.memberLimit ? (
            <FullPool shortId={pool.shortId} memberLimit={pool.memberLimit} />
          ) : null}
          <Card title={<h2>{t('inviteLink')}</h2>}>
            <div className={forms.form}>
              <InviteLink link={await inviteLinkOf(pool)} pool={pool.name} joining={pool.joining} />
              {admin ? <HowPeopleJoin poolId={pool.id} joining={pool.joining} /> : null}
            </div>
          </Card>
          {requests.length === 0 ? null : <Askers poolId={pool.id} requests={requests} />}
        </div>
        <MemberList pool={pool} members={members} />
      </div>
    </>
  );
}
