'use client';

import { useToast } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useEffectEvent,
  useState,
  useSyncExternalStore,
} from 'react';
import { isRefusal, problemCode } from '../../../../../lib/api-problems.ts';
import { type Autosave, createAutosave, type Entries } from '../../../../../lib/autosave.ts';
import { browserApi } from '../../../../../lib/browser-api.ts';
import { type PickTarget, pickKey } from '../../../../../lib/picks.ts';
import type { SavedPick } from '../../../../../lib/pools.ts';
import type { Score } from '../../../../../lib/results.ts';
import { usePoolRefresh } from './live-pool.client.tsx';

type PickAutosave = Autosave<PickTarget, Score, SavedPick>;

const patienceMs = 15_000;
const Saver = createContext<PickAutosave | null>(null);

export interface PickSaverProps {
  readonly poolId: string;
  readonly children?: ReactNode;
}

export function PickSaver({ poolId, children }: PickSaverProps) {
  const t = useTranslations('picks');
  const toast = useToast();
  const refresh = usePoolRefresh();
  const { mutateAsync } = browserApi.useMutation(
    'put',
    '/api/v1/pools/{poolId}/score-picks/{matchId}',
    { networkMode: 'always' }
  );

  async function save({ matchId, homeTeamId, awayTeamId }: PickTarget, goals: Score) {
    const saved: SavedPick | undefined = await mutateAsync({
      params: { path: { poolId, matchId } },
      body: { homeTeamId, awayTeamId, ...goals },
      keepalive: true,
      signal: AbortSignal.timeout(patienceMs),
    });
    if (saved === undefined) {
      throw new Error('the pick got no answer');
    }
    return saved;
  }

  const [autosave] = useState(() => createAutosave({ keyOf: pickKey, isFinal: isRefusal, save }));

  function reasonOf(error: unknown, match: string): string {
    switch (problemCode(error)) {
      case 'pick.locked':
        return t('isLocked', { match });
      case 'match.teams_changed':
      case 'match.not_found':
        return t('hasChanged', { match });
      default:
        return t('isLost', { match });
    }
  }

  const tell = useEffectEvent(({ title }: PickTarget, error: unknown) => {
    toast.show({ message: reasonOf(error, title), tone: 'danger' });
  });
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

  return <Saver value={autosave}>{children}</Saver>;
}

export interface PickSaving {
  readonly entries: Entries<Score, SavedPick>;
  readonly put: PickAutosave['put'];
}

export function usePickSaving(): PickSaving {
  const autosave = useContext(Saver);
  if (autosave === null) {
    throw new Error('usePickSaving needs a PickSaver around it');
  }
  const entries = useSyncExternalStore(autosave.subscribe, autosave.read, autosave.read);
  return { entries, put: autosave.put };
}
