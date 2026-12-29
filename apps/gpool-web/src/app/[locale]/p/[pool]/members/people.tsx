import { Avatar, Card, Icon, LinkButton, List, ListRow, PageSection, Pill } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { Link } from '../../../../../lib/link.ts';
import {
  memberPath,
  type Pool,
  type PoolMember,
  type PoolRequest,
} from '../../../../../lib/pools.ts';
import page from '../../../layout.module.css';
import { useMoments } from '../moments.ts';
import { Decide } from './decide.client.tsx';
import styles from './members.module.css';

const listId = 'members';
const countId = 'member-count';

export interface AskersProps {
  readonly poolId: string;
  readonly requests: readonly PoolRequest[];
}

export function Askers({ poolId, requests }: AskersProps) {
  const t = useTranslations('members');
  const { momentOf } = useMoments();
  return (
    <PageSection title={t('asking')} end={requests.length}>
      <ul className={styles.askers}>
        {requests.map((request) => (
          <li key={request.id}>
            <Card>
              <div className={styles.asker}>
                <Avatar name={request.name} />
                <div className={styles.who}>
                  <strong>{request.name}</strong>
                  <span className={page.hint}>
                    {t('asked', { when: momentOf(request.createdAt) })}
                  </span>
                </div>
                <Decide
                  poolId={poolId}
                  request={{ id: request.id, name: request.name }}
                  focusAfterwards={listId}
                />
              </div>
            </Card>
          </li>
        ))}
      </ul>
    </PageSection>
  );
}

export function Joined({ at }: { readonly at: string }) {
  const t = useTranslations('members');
  const { dayOf } = useMoments();
  return t('joined', { when: dayOf(at) });
}

export function LeaveLink() {
  const t = useTranslations('members');
  return (
    <p className={page.actions}>
      {t('wantToLeave')}
      <LinkButton render={<Link href="/account#pools" />} variant="ghost" size="sm">
        {t('toAccount')}
      </LinkButton>
    </p>
  );
}

export interface MemberListProps {
  readonly pool: Pick<Pool, 'shortId' | 'role'>;
  readonly members: readonly PoolMember[];
}

export function MemberList({ pool, members }: MemberListProps) {
  const t = useTranslations('members');
  const pools = useTranslations('pools');
  const manages = pool.role === 'admin';
  return (
    <PageSection
      id={listId}
      tabIndex={-1}
      aria-labelledby={countId}
      title={<span id={countId}>{pools('members', { count: members.length })}</span>}
    >
      <Card>
        <List>
          {members.map(({ id, name, you, role, joinedAt }) => {
            const pill = role === 'admin' ? <Pill tone="neutral">{pools('admin')}</Pill> : null;
            const row = {
              lead: <Avatar name={name} />,
              title: you ? t('you', { name }) : name,
              detail: <Joined at={joinedAt} />,
            };
            return manages ? (
              <ListRow
                key={id}
                {...row}
                render={<Link href={memberPath(pool.shortId, id)} />}
                end={
                  <>
                    {pill}
                    <Icon name="chevron-right" />
                  </>
                }
              />
            ) : (
              <ListRow key={id} {...row} end={pill} />
            );
          })}
        </List>
      </Card>
      <LeaveLink />
    </PageSection>
  );
}
