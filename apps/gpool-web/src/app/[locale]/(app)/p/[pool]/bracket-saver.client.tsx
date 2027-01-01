'use client';

import type { GroupPick } from 'gpool-bracket';
import { useTranslations } from 'next-intl';
import { createContext, type ReactNode, useContext, useState } from 'react';
import { problemCode } from '../../../../../lib/api-problems.ts';
import type { Autosave } from '../../../../../lib/autosave.ts';
import type { BracketEntries } from '../../../../../lib/brackets.ts';
import { browserApi } from '../../../../../lib/browser-api.ts';
import type { SavedGroupPick, SavedWinnerPick } from '../../../../../lib/pools.ts';
import {
  alwaysSending,
  useEntries,
  useNotices,
  usePoolAutosave,
  whileLeaving,
} from './pool-autosave.client.ts';

interface BracketAutosave {
  readonly groups: Autosave<string, GroupPick, SavedGroupPick>;
  readonly winners: Autosave<string, string, SavedWinnerPick>;
}

const Saver = createContext<BracketAutosave | null>(null);

export interface BracketSaverProps {
  readonly poolId: string;
  readonly children?: ReactNode;
}

function byId(id: string): string {
  return id;
}

export function BracketSaver({ poolId, children }: BracketSaverProps) {
  const t = useTranslations('bracket');
  const tell = useNotices();
  const group = browserApi.useMutation(
    'put',
    '/api/v1/pools/{poolId}/group-picks/{groupId}',
    alwaysSending
  );
  const winner = browserApi.useMutation(
    'put',
    '/api/v1/pools/{poolId}/winner-picks/{matchId}',
    alwaysSending
  );

  function reasonOf(error: unknown): string {
    switch (problemCode(error)) {
      case 'bracket.locked':
        return t('isLocked');
      case 'bracket.teams_changed':
      case 'group.not_found':
      case 'match.not_found':
        return t('hasChanged');
      default:
        return t('isLost');
    }
  }

  const onLost = (_id: string, error: unknown) => tell(reasonOf(error));
  const groups: BracketAutosave['groups'] = usePoolAutosave({
    keyOf: byId,
    save: (groupId: string, { teamIds, wildCard }: GroupPick) =>
      group.mutateAsync({
        params: { path: { poolId, groupId } },
        body: { teamIds: [...teamIds], wildCard },
        ...whileLeaving(),
      }),
    onLost,
  });
  const winners: BracketAutosave['winners'] = usePoolAutosave({
    keyOf: byId,
    save: (matchId: string, teamId: string) =>
      winner.mutateAsync({
        params: { path: { poolId, matchId } },
        body: { teamId },
        ...whileLeaving(),
      }),
    onLost,
  });
  const [autosave] = useState({ groups, winners });
  return <Saver value={autosave}>{children}</Saver>;
}

export interface BracketSaving {
  readonly entries: BracketEntries;
  readonly putGroup: BracketAutosave['groups']['put'];
  readonly putWinner: BracketAutosave['winners']['put'];
}

export function useBracketSaving(): BracketSaving {
  const autosave = useContext(Saver);
  if (autosave === null) {
    throw new Error('useBracketSaving needs a BracketSaver around it');
  }
  return {
    entries: { groups: useEntries(autosave.groups), winners: useEntries(autosave.winners) },
    putGroup: autosave.groups.put,
    putWinner: autosave.winners.put,
  };
}
