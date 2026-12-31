import { PageHeader } from '@zigordev/ui';
import { getLocale, getTranslations } from 'next-intl/server';
import { redirect } from '../../../../../../../i18n/navigation.ts';
import { fewestPeople, peopleIn, poolPath } from '../../../../../../../lib/pools.ts';
import { requirePool } from '../../../../../../../lib/pools-api.ts';
import { titleOf } from '../../../../../../../lib/seasons.ts';
import { crumbs } from '../../../../crumbs.tsx';
import { PoolTitle } from '../../pool-title.tsx';
import { EditSettings } from './edit-settings.client.tsx';

export const dynamic = 'force-dynamic';

interface SettingsProps {
  readonly params: Promise<{ readonly pool: string }>;
}

export default async function Settings({ params }: SettingsProps) {
  const pool = await requirePool((await params).pool, '/manage/settings');
  const { id, shortId, name, memberLimit, note } = pool;
  const locale = await getLocale();
  if (pool.role !== 'admin') {
    redirect({ href: poolPath(shortId), locale });
  }
  const nav = await getTranslations('nav');
  const t = await getTranslations('settings');
  return (
    <>
      <PoolTitle pool={pool} names={[nav('settings')]} />
      <PageHeader
        breadcrumbs={
          await crumbs([{ href: poolPath(shortId), label: nav('pool') }], nav('settings'))
        }
        title={nav('settings')}
        description={t('follows', { season: titleOf(pool.season, locale) })}
      />
      <EditSettings
        pool={{ id, shortId, name, memberLimit, note: note?.text ?? '' }}
        least={Math.max(fewestPeople, peopleIn(pool))}
      />
    </>
  );
}
