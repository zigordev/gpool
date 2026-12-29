'use client';

import { useToast } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { useSyncExternalStore } from 'react';

const neverChanges = () => () => {};
const canShareHere = () => typeof navigator.share === 'function';

export interface Invite {
  readonly canShare: boolean;
  readonly copy: () => Promise<void>;
  readonly share: () => Promise<void>;
}

export function useInvite(link: string, pool: string): Invite {
  const t = useTranslations('members');
  const invitation = useTranslations('invitation');
  const toast = useToast();
  const canShare = useSyncExternalStore(neverChanges, canShareHere, () => false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      toast.show({ message: t('copied'), tone: 'success' });
    } catch {
      toast.show({ message: t('copyFailed'), tone: 'danger' });
    }
  }

  async function share() {
    try {
      await navigator.share({ title: invitation('pageTitle', { pool }), url: link });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        await copy();
      }
    }
  }

  return { canShare, copy, share };
}
