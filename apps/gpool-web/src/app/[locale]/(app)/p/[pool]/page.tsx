import {
  Avatar,
  AvatarGroup,
  Card,
  Icon,
  LinkButton,
  List,
  ListRow,
  PageSection,
} from '@zigordev/ui';
import { getFormatter, getTranslations } from 'next-intl/server';
import { inviteLinkOf } from '../../../../../lib/invite-link.ts';
import { Link } from '../../../../../lib/link.ts';
import { poolPath } from '../../../../../lib/pools.ts';
import { changesOf, membersOf, requirePool, rulesOf } from '../../../../../lib/pools-api.ts';
import page from '../../layout.module.css';
import { ChangeList } from './change-list.tsx';
import { InviteButton } from './invite-button.client.tsx';
import { LockLabel } from './lock-rule.tsx';
import { NoteCard } from './note-card.tsx';
import { poolHeader } from './pool-header.tsx';
import { RulesCard } from './rules-card.tsx';

export const dynamic = 'force-dynamic';

const shownMembers = 6;
const shownChanges = 3;

interface PoolPageProps {
  readonly params: Promise<{ readonly pool: string }>;
}

export default async function PoolPage({ params }: PoolPageProps) {
  const pool = await requirePool((await params).pool);
  const [rules, members, { items: changes }] = await Promise.all([
    rulesOf(pool.id),
    membersOf(pool.id, shownMembers),
    changesOf(pool.id, { limit: shownChanges }),
  ]);
  const pools = await getTranslations('pools');
  const nav = await getTranslations('nav');
  const scoring = await getTranslations('scoring');
  const locks = await getTranslations('locks');
  const t = await getTranslations('pool');
  const format = await getFormatter();
  const others = pool.memberCount - members.length;
  const count = pools('members', { count: pool.memberCount });
  const asking = pool.requestCount ?? 0;
  const membersPath = poolPath(pool.shortId, '/members');
  return (
    <>
      {await poolHeader(pool, nav('pool'))}
      {pool.role === 'admin' ? (
        <PageSection title={nav('manage')}>
          <Card>
            <List>
              <ListRow
                render={<Link href={poolPath(pool.shortId, '/manage/settings')} />}
                lead={<Icon name="settings" />}
                title={nav('settings')}
                detail={t('settings')}
                end={<Icon name="chevron-right" />}
              />
              <ListRow
                render={<Link href={membersPath} />}
                lead={<Icon name="user-plus" />}
                title={nav('members')}
                detail={asking === 0 ? count : `${count} · ${pools('asking', { count: asking })}`}
                end={<Icon name="chevron-right" />}
              />
              <ListRow
                render={<Link href={poolPath(pool.shortId, '/manage/scoring')} />}
                lead={<Icon name="sliders-horizontal" />}
                title={scoring('title')}
                detail={t('scoring')}
                end={<Icon name="chevron-right" />}
              />
              <ListRow
                render={<Link href={poolPath(pool.shortId, '/manage/locks')} />}
                lead={<Icon name="lock" />}
                title={locks('title')}
                detail={<LockLabel picksLock={pool.picksLock} />}
                end={<Icon name="chevron-right" />}
              />
            </List>
          </Card>
          <p className={page.hint}>{t('manageNote')}</p>
        </PageSection>
      ) : null}
      {pool.note === null ? null : (
        <NoteCard shortId={pool.shortId} note={pool.note} canEdit={pool.role === 'admin'} />
      )}
      <RulesCard shortId={pool.shortId} rules={rules} canEdit={pool.role === 'admin'} />
      <Card
        title={
          <h2>
            <Link className={page.opens} href={membersPath}>
              {count}
              <Icon name="chevron-right" />
            </Link>
          </h2>
        }
        end={<InviteButton link={await inviteLinkOf(pool)} pool={pool.name} />}
      >
        <div className={page.actions}>
          <AvatarGroup label={format.list(members.map(({ name }) => name))}>
            {members.map((member) => (
              <Avatar key={member.id} name={member.name} />
            ))}
          </AvatarGroup>
          {others > 0 ? <span>{t('others', { count: others })}</span> : null}
        </div>
      </Card>
      <Card
        title={<h2>{t('history')}</h2>}
        end={
          <LinkButton
            render={<Link href={poolPath(pool.shortId, '/history')} />}
            variant="outline"
            tone="neutral"
            size="sm"
          >
            {t('allChanges')}
          </LinkButton>
        }
      >
        <ChangeList changes={changes} />
      </Card>
    </>
  );
}
