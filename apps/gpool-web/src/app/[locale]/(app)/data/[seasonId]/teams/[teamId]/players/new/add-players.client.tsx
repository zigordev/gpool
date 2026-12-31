'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from '../../../../../../../../../i18n/navigation.ts';
import { problemCode } from '../../../../../../../../../lib/api-problems.ts';
import { browserApi } from '../../../../../../../../../lib/browser-api.ts';
import { type PlayerProblem, teamPath } from '../../../../../../../../../lib/seasons.ts';
import { PasteList } from '../../../../../paste-list.client.tsx';
import { Squad } from '../../../../../squad.tsx';

export interface AddPlayersProps {
  readonly seasonId: string;
  readonly teamId: string;
}

const takenCodes = new Set<string | undefined>(['player.exists', 'player.number_taken']);

export function AddPlayers({ seasonId, teamId }: AddPlayersProps) {
  const t = useTranslations('playerList');
  const list = useTranslations('pasteList');
  const router = useRouter();
  const read = browserApi.useMutation('post', '/api/v1/teams/{teamId}/read-players');
  const add = browserApi.useMutation('post', '/api/v1/teams/{teamId}/players');
  const params = { path: { teamId } };

  function wordsOf({ line, text, code }: PlayerProblem): string {
    switch (code) {
      case 'position_unknown':
        return t('positionUnknown', { line, text });
      case 'position_missing':
        return t('positionMissing', { line, text });
      case 'player_twice':
        return t('playerTwice', { line, text });
      case 'number_twice':
        return t('numberTwice', { line, text });
      case 'name_missing':
        return t('nameMissing', { line, text });
      case 'name_too_long':
        return list('nameTooLong', { line, text });
    }
  }

  return (
    <PasteList
      label={t('label')}
      hint={t('hint')}
      nothing={t('nothing')}
      read={(text) => read.mutateAsync({ params, body: { text } })}
      outcomeOf={({ players, problems }) => ({
        problems: problems.map(wordsOf),
        understood: players.length === 0 ? null : <Squad players={players} />,
        ready: t('ready', { count: players.length }),
        save: t('save', { count: players.length }),
      })}
      save={async ({ players }) => {
        await add.mutateAsync({ params, body: { players } });
        router.push(teamPath(seasonId, teamId));
        router.refresh();
      }}
      refusalOf={(error) => (takenCodes.has(problemCode(error)) ? t('taken') : undefined)}
    />
  );
}
