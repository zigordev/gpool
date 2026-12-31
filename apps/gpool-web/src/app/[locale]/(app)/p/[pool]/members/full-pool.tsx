import { Alert, LinkButton } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { Link } from '../../../../../../lib/link.ts';
import { mostPeople, type Pool, poolPath } from '../../../../../../lib/pools.ts';
import page from '../../../layout.module.css';

export function FullPool({ shortId, memberLimit }: Pick<Pool, 'shortId' | 'memberLimit'>) {
  const t = useTranslations('members');
  return (
    <Alert tone="warning" title={t('full')}>
      <p>{t('fullText', { limit: memberLimit })}</p>
      {memberLimit < mostPeople ? (
        <div className={page.answers}>
          <LinkButton
            render={<Link href={poolPath(shortId, '/manage/settings')} />}
            variant="outline"
            tone="neutral"
            size="sm"
          >
            {t('toLimit')}
          </LinkButton>
        </div>
      ) : null}
    </Alert>
  );
}
