'use client';

import { Segment, SegmentedControl, useToast } from '@zigordev/ui';
import { startTransition, useOptimistic } from 'react';
import { useRouter } from '../../../i18n/navigation.ts';
import { problemCode } from '../../../lib/api-problems.ts';
import styles from '../forms.module.css';
import page from './layout.module.css';

export interface SavedChoiceProps<Value extends string> {
  readonly label: string;
  readonly options: readonly { readonly value: Value; readonly label: string }[];
  readonly value: Value;
  readonly onSave: (chosen: Value) => Promise<unknown>;
  readonly failureOf: (error: unknown) => string;
}

export function SavedChoice<Value extends string>({
  label,
  options,
  value,
  onSave,
  failureOf,
}: SavedChoiceProps<Value>) {
  const router = useRouter();
  const toast = useToast();
  const [shown, show] = useOptimistic(value);

  function choose(chosen: Value) {
    if (chosen === shown) {
      return;
    }
    startTransition(async () => {
      show(chosen);
      try {
        await onSave(chosen);
      } catch (error) {
        toast.show({ message: failureOf(error), tone: 'danger' });
        if (problemCode(error) === undefined) {
          return;
        }
      }
      router.refresh();
    });
  }

  return (
    <div className={styles.saved}>
      <span className={page.hint}>{label}</span>
      <SegmentedControl label={label}>
        {options.map((option) => (
          <Segment
            key={option.value}
            current={option.value === shown}
            onClick={() => choose(option.value)}
          >
            {option.label}
          </Segment>
        ))}
      </SegmentedControl>
    </div>
  );
}
