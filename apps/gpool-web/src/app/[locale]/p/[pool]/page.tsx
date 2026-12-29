import { Avatar, AvatarGroup, Card, LinkButton } from '@zigordev/ui';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Link } from '../../../../lib/link.ts';
import { poolPath } from '../../../../lib/pools.ts';
import { changesOf, membersOf, requirePool } from '../../../../lib/pools-api.ts';
import page from '../../layout.module.css';
import { ChangeList } from './change-list.tsx';
import { poolHeader } from './pool-header.tsx';

export const dynamic = 'force-dynamic';

const shownMembers = 6;
const shownChanges = 3;

interface PoolPageProps {
  readonly params: Promise<{ readonly pool: string }>;
}

export default async function PoolPage({ params }: PoolPageProps) {
  const pool = await requirePool((await params).pool);
  const [members, { items: changes }] = await Promise.all([
    membersOf(pool.id, shownMembers),
    changesOf(pool.id, { limit: shownChanges }),
  ]);
  const pools = await getTranslations('pools');
  const nav = await getTranslations('nav');
  const t = await getTranslations('pool');
  const format = await getFormatter();
  const others = pool.memberCount - members.length;
  return (
    <>
      {await poolHeader(pool, nav('pool'))}
      <Card title={<h2>{pools('members', { count: pool.memberCount })}</h2>}>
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
