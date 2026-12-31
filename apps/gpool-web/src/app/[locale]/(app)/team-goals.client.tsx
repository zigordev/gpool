'use client';

import { NumberStepper } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import type { Goals } from '../../../lib/results.ts';
import page from './layout.module.css';
import styles from './team-goals.module.css';

export interface TeamGoalsProps {
  readonly title?: string;
  readonly label?: string;
  readonly hint?: string;
  readonly names: { readonly home: string; readonly away: string };
  readonly goals: Goals;
  readonly onChange: (goals: Goals) => void;
  readonly areKicks?: boolean;
  readonly readOnly?: boolean;
}

export function TeamGoals({
  title,
  label,
  hint,
  names,
  goals,
  onChange,
  areKicks = false,
  readOnly = false,
}: TeamGoalsProps) {
  const t = useTranslations('result');
  const hintId = useId();
  return (
    <fieldset
      className={styles.teams}
      aria-label={label}
      aria-describedby={hint === undefined ? undefined : hintId}
    >
      {title === undefined ? null : <legend>{title}</legend>}
      {hint === undefined ? null : (
        <p id={hintId} className={page.hint}>
          {hint}
        </p>
      )}
      {(['home', 'away'] as const).map((side) => {
        const team = names[side];
        return (
          <div key={side} className={styles.team}>
            <span>{team}</span>
            <NumberStepper
              label={areKicks ? t('kicks', { team }) : t('goals', { team })}
              incrementLabel={areKicks ? t('moreKicks', { team }) : t('moreGoals', { team })}
              decrementLabel={areKicks ? t('fewerKicks', { team }) : t('fewerGoals', { team })}
              placeholder="–"
              min={0}
              max={99}
              value={goals[side]}
              onValueChange={(count) => onChange({ ...goals, [side]: count })}
              readOnly={readOnly}
            />
          </div>
        );
      })}
    </fieldset>
  );
}
