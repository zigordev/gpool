'use client';

import { Card, Icon, type IconName } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import type { SavingState } from '../../../../../../lib/autosave.ts';
import { pickAfter, type ShownPick } from '../../../../../../lib/picks.ts';
import type { PickedMatch } from '../../../../../../lib/pools.ts';
import type { Goals, Score } from '../../../../../../lib/results.ts';
import { TeamGoals } from '../../../team-goals.client.tsx';
import styles from './picks.module.css';

interface Side {
  readonly id: string;
  readonly name: string;
}

export interface MatchToPick extends Pick<PickedMatch, 'id' | 'locksAt' | 'open' | 'pick'> {
  readonly time: string;
  readonly home: Side;
  readonly away: Side;
}

export interface PickCardProps {
  readonly match: MatchToPick;
  readonly title: string;
  readonly shown: ShownPick;
  readonly onChange: (goals: Score) => void;
}

const noGoals: Goals = { home: null, away: null };

export function PickCard({ match, title, shown, onChange }: PickCardProps) {
  const { home, away, time, open } = match;

  function change(goals: Goals) {
    const next = pickAfter(shown.goals, goals);
    if (next !== null) {
      onChange(next);
    }
  }

  return (
    <Card
      label={
        <div className={styles.top}>
          <span>{time}</span>
          <PickState state={shown.state} open={open} />
        </div>
      }
    >
      <TeamGoals
        label={title}
        names={{ home: home.name, away: away.name }}
        goals={shown.goals ?? noGoals}
        onChange={change}
        readOnly={!open}
      />
    </Card>
  );
}

type Said = SavingState | 'none' | 'locked';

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

function PickState({ state, open }: Pick<ShownPick, 'state'> & Pick<MatchToPick, 'open'>) {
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
