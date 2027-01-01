'use client';

import { useToast } from '@zigordev/ui';
import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from 'react';
import { isRefusal } from '../../../../../lib/api-problems.ts';
import {
  type Autosave,
  type AutosaveOptions,
  createAutosave,
  type Entries,
} from '../../../../../lib/autosave.ts';
import { usePoolRefresh } from './live-pool.client.tsx';

const patienceMs = 15_000;

export const alwaysSending = { networkMode: 'always' } as const;

export function whileLeaving() {
  return { keepalive: true, signal: AbortSignal.timeout(patienceMs) };
}

export function useNotices(): (message: string) => void {
  const toast = useToast();
  const shown = useRef(new Map<string, string>());
  return (message) => {
    const before = shown.current.get(message);
    if (before !== undefined) {
      toast.close(before);
    }
    shown.current.set(message, toast.show({ message, tone: 'danger' }));
  };
}

export interface PoolAutosaveOptions<Target, Value, Answer>
  extends Pick<AutosaveOptions<Target, Value, Answer>, 'keyOf'> {
  readonly save: (target: Target, value: Value) => Promise<Answer | undefined>;
  readonly onLost: (target: Target, error: unknown) => void;
}

export function usePoolAutosave<Target, Value, Answer>({
  keyOf,
  save,
  onLost,
}: PoolAutosaveOptions<Target, Value, Answer>): Autosave<Target, Value, Answer> {
  const refresh = usePoolRefresh();

  async function saveWithAnswer(target: Target, value: Value): Promise<Answer> {
    const answer = await save(target, value);
    if (answer === undefined) {
      throw new Error('the pick got no answer');
    }
    return answer;
  }

  const [autosave] = useState(() =>
    createAutosave({ keyOf, isFinal: isRefusal, save: saveWithAnswer })
  );

  const tell = useEffectEvent(onLost);
  const askAgain = useEffectEvent(() => refresh());

  useEffect(() => {
    const here = new AbortController();
    const close = autosave.open((target, error) => {
      tell(target, error);
      if (!here.signal.aborted) {
        askAgain();
      }
    });
    const { signal } = here;
    document.addEventListener('visibilitychange', autosave.sendNow, { signal });
    window.addEventListener('online', autosave.sendNow, { signal });
    return () => {
      here.abort();
      close();
    };
  }, [autosave]);

  return autosave;
}

export function useEntries<Target, Value, Answer>({
  subscribe,
  read,
}: Pick<Autosave<Target, Value, Answer>, 'subscribe' | 'read'>): Entries<Value, Answer> {
  return useSyncExternalStore(subscribe, read, read);
}
