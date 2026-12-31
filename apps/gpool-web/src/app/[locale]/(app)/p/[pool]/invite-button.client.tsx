'use client';

import { Button, Icon } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { useInvite } from '../../../../../lib/invite.ts';

export interface InviteButtonProps {
  readonly link: string;
  readonly pool: string;
}

export function InviteButton({ link, pool }: InviteButtonProps) {
  const t = useTranslations('pool');
  const { canShare, share, copy } = useInvite(link, pool);
  return (
    <Button
      variant="soft"
      size="sm"
      startIcon={<Icon name="share-2" />}
      onClick={canShare ? share : copy}
    >
      {t('invite')}
    </Button>
  );
}
