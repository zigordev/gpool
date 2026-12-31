'use client';

import { useTranslations } from 'next-intl';
import { createContext, type ReactNode, useContext } from 'react';
import { problemCode } from '../../../../../lib/api-problems.ts';
import type { Autosave, Entries } from '../../../../../lib/autosave.ts';
import { browserApi } from '../../../../../lib/browser-api.ts';
import { type PickTarget, pickKey } from '../../../../../lib/picks.ts';
import type { SavedPick } from '../../../../../lib/pools.ts';
import type { Score } from '../../../../../lib/results.ts';
import {
  alwaysSending,
  useEntries,
  useNotices,
  usePoolAutosave,
  whileLeaving,
} from './pool-autosave.client.ts';

type PickAutosave = Autosave<PickTarget, Score, SavedPick>;

const Saver = createContext<PickAutosave | null>(null);

export interface PickSaverProps {
  readonly poolId: string;
  readonly children?: ReactNode;
}

export function PickSaver({ poolId, children }: PickSaverProps) {
  const t = useTranslations('picks');
  const tell = useNotices();
  const { mutateAsync } = browserApi.useMutation(
    'put',
    '/api/v1/pools/{poolId}/score-picks/{matchId}',
    alwaysSending
  );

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

  const autosave: PickAutosave = usePoolAutosave({
    keyOf: pickKey,
    save: ({ matchId, homeTeamId, awayTeamId }: PickTarget, goals: Score) =>
      mutateAsync({
        params: { path: { poolId, matchId } },
        body: { homeTeamId, awayTeamId, ...goals },
        ...whileLeaving(),
      }),
    onLost: ({ title }, error) => tell(reasonOf(error, title)),
  });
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
  return { entries: useEntries(autosave), put: autosave.put };
}
