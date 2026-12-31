'use client';

import { Card } from '@zigordev/ui';
import { pickAfter, type ShownPick } from '../../../../../../lib/picks.ts';
import type { PickedMatch } from '../../../../../../lib/pools.ts';
import type { Goals, Score } from '../../../../../../lib/results.ts';
import { TeamGoals } from '../../../team-goals.client.tsx';
import { PickState } from './pick-state.client.tsx';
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
