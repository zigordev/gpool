'use client';

import type { GroupPick } from 'gpool-bracket';
import { useLocale } from 'next-intl';
import { useEffect, useEffectEvent, useRef } from 'react';
import {
  type ReadyBracket,
  type ShownBracket,
  shownBracket,
  teamsOf,
} from '../../../../../../../lib/brackets.ts';
import { useBracketSaving } from '../../bracket-saver.client.tsx';

export interface Filling extends Pick<ReadyBracket, 'tree' | 'open'> {
  readonly shown: ShownBracket;
  readonly nameOf: (teamId: string) => string;
  readonly pickGroup: (groupId: string, change: Partial<GroupPick>) => void;
  readonly pickWinner: (matchId: string, teamId: string) => void;
}

export function useFilling(bracket: ReadyBracket): Filling {
  const { tree, open } = bracket;
  const locale = useLocale();
  const { entries, putGroup, putWinner } = useBracketSaving();
  const shown = shownBracket(bracket, entries);
  const names = new Map(teamsOf(tree).map((team) => [team.id, team.names[locale]]));
  return {
    tree,
    open,
    shown,
    nameOf: (teamId) => names.get(teamId) ?? '',
    pickGroup(groupId, change) {
      const teamIds = shown.orders.get(groupId) ?? [];
      const wildCard = shown.wildCards?.groupIds.includes(groupId) ?? false;
      putGroup(groupId, { teamIds, wildCard, ...change });
    },
    pickWinner: putWinner,
  };
}

export function useEarlyPresses(keep: (inputs: readonly HTMLInputElement[]) => void) {
  const fields = useRef<HTMLFieldSetElement>(null);
  const keepEarly = useEffectEvent(() =>
    keep([...(fields.current?.querySelectorAll('input') ?? [])])
  );
  useEffect(() => keepEarly(), []);
  return fields;
}
