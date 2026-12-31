import { Card, LinkButton } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { Link } from '../../../../../lib/link.ts';
import { poolPath, type Rules } from '../../../../../lib/pools.ts';
import { RulesInShort } from '../../rules-in-short.tsx';
import { EditLink } from './edit-link.tsx';

export interface RulesCardProps {
  readonly shortId: string;
  readonly rules: Rules;
  readonly canEdit?: boolean;
}

export function RulesCard({ shortId, rules, canEdit = false }: RulesCardProps) {
  const t = useTranslations('rules');
  return (
    <Card
      title={<h2>{t('title')}</h2>}
      end={
        <>
          {canEdit ? <EditLink shortId={shortId} what="rules" /> : null}
          <LinkButton
            render={<Link href={poolPath(shortId, '/rules')} />}
            variant="outline"
            tone="neutral"
            size="sm"
          >
            {t('all')}
          </LinkButton>
        </>
      }
    >
      <p>
        <RulesInShort rules={rules} />
      </p>
    </Card>
  );
}
