'use client';

import { Icon, type IconName } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import type { ShownPick } from '../../../../../../lib/picks.ts';
import styles from './picks.module.css';

type Said = ShownPick['state'] | 'locked';

const calmMs = 400;

const icons: Partial<Record<Said, IconName>> = {
  saved: 'check',
  unsaved: 'circle-alert',
  locked: 'lock',
};

function useCalm(now: Said): Said {
  const [said, say] = useState(now);
  if (now !== 'saving' && now !== said) {
    say(now);
  }
  useEffect(() => {
    if (now !== 'saving') {
      return;
    }
    const timer = setTimeout(() => say('saving'), calmMs);
    return () => clearTimeout(timer);
  }, [now]);
  return said;
}

export interface PickStateProps {
  readonly state: ShownPick['state'];
  readonly open: boolean;
}

export function PickState({ state, open }: PickStateProps) {
  const t = useTranslations('picks');
  const underway = state === 'saving' || state === 'unsaved';
  const said = useCalm(open || underway ? state : 'locked');
  const icon = icons[said];
  const words = {
    none: t('none'),
    saving: t('saving'),
    saved: t('saved'),
    unsaved: t('unsaved'),
    locked: t('locked'),
  };
  return (
    <span role="status" className={styles.state} data-state={said}>
      {icon === undefined ? null : <Icon name={icon} />}
      {words[said]}
    </span>
  );
}
