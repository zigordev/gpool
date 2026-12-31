import { Card, PageSection, Pill } from '@zigordev/ui';
import { useLocale, useTranslations } from 'next-intl';
import type { Pool } from '../../../../lib/pools.ts';
import { titleOf } from '../../../../lib/seasons.ts';
import forms from '../../forms.module.css';
import page from '../layout.module.css';
import { LeavePool } from './leave-pool.client.tsx';

const sectionId = 'pools';
const titleId = 'your-pools';

export interface YourPoolsProps {
  readonly pools: readonly { readonly pool: Pool; readonly nextAdmin: string | null }[];
}

export function YourPools({ pools }: YourPoolsProps) {
  const t = useTranslations('pools');
  const leaving = useTranslations('leaving');
  const locale = useLocale();
  return (
    <PageSection
      id={sectionId}
      tabIndex={-1}
      className={forms.section}
      aria-labelledby={titleId}
      title={<span id={titleId}>{t('title')}</span>}
    >
      {pools.length === 0 ? (
        <p>{leaving('none')}</p>
      ) : (
        <ul className={forms.cards}>
          {pools.map(({ pool, nextAdmin }) => (
            <li key={pool.id}>
              <Card
                title={<h3>{pool.name}</h3>}
                end={pool.role === 'admin' ? <Pill tone="neutral">{t('admin')}</Pill> : null}
              >
                <div className={forms.choices}>
                  <p className={page.hint}>
                    {`${titleOf(pool.season, locale)} · ${t('members', { count: pool.memberCount })}`}
                  </p>
                  <LeavePool pool={pool} nextAdmin={nextAdmin} focusAfterwards={sectionId} />
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </PageSection>
  );
}
