'use client';

import { Button, Icon, TextField } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { useInvite } from '../../../../../../lib/invite.ts';
import type { Pool } from '../../../../../../lib/pools.ts';
import forms from '../../../../forms.module.css';
import page from '../../../layout.module.css';

export interface InviteLinkProps {
  readonly link: string;
  readonly pool: string;
  readonly joining: Pool['joining'];
}

export function InviteLink({ link, pool, joining }: InviteLinkProps) {
  const t = useTranslations('members');
  const { canShare, share, copy } = useInvite(link, pool);
  const code = new URL(link).searchParams.get('code') ?? '';
  return (
    <div className={forms.form}>
      <TextField
        label={t('link')}
        description={joining === 'at_once' ? t('canJoin', { code }) : t('canAsk', { code })}
        value={link.replace(/^https?:\/\//, '')}
        readOnly
        onFocus={(event) => event.currentTarget.select()}
      />
      <div className={page.actions}>
        <Button variant="soft" size="sm" startIcon={<Icon name="copy" />} onClick={copy}>
          {t('copy')}
        </Button>
        {canShare ? (
          <Button variant="soft" size="sm" startIcon={<Icon name="share-2" />} onClick={share}>
            {t('share')}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
