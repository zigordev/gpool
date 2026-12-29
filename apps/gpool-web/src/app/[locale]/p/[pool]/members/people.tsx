import { Avatar, Card, List, ListRow, PageSection, Pill } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import type { PoolMember, PoolRequest } from '../../../../../lib/pools.ts';
import { useMoments } from '../moments.ts';
import { Decide } from './decide.client.tsx';
import styles from './members.module.css';

const listId = 'members';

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
                  <span className={styles.hint}>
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

export interface MemberListProps {
  readonly members: readonly PoolMember[];
}

export function MemberList({ members }: MemberListProps) {
  const t = useTranslations('members');
  const pools = useTranslations('pools');
  const { dayOf } = useMoments();
  return (
    <PageSection id={listId} tabIndex={-1} title={pools('members', { count: members.length })}>
      <Card>
        <List>
          {members.map(({ id, name, you, role, joinedAt }) => (
            <ListRow
              key={id}
              lead={<Avatar name={name} />}
              title={you ? t('you', { name }) : name}
              detail={t('joined', { when: dayOf(joinedAt) })}
              end={role === 'admin' ? <Pill tone="neutral">{pools('admin')}</Pill> : null}
            />
          ))}
        </List>
      </Card>
    </PageSection>
  );
}
