'use client';

import { Card, List, ListRow, Pill } from '@zigordev/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from '../../../../../../../i18n/navigation.ts';
import { problemCode } from '../../../../../../../lib/api-problems.ts';
import { browserApi } from '../../../../../../../lib/browser-api.ts';
import {
  type Group,
  otherNameOf,
  type TeamProblem,
  type TeamsReading,
} from '../../../../../../../lib/seasons.ts';
import styles from '../../../data.module.css';
import { PasteList } from '../../../paste-list.client.tsx';

export interface AddTeamsProps {
  readonly seasonId: string;
  readonly groups: readonly Group[];
}

export function AddTeams({ seasonId, groups }: AddTeamsProps) {
  const t = useTranslations('teamList');
  const list = useTranslations('pasteList');
  const router = useRouter();
  const read = browserApi.useMutation('post', '/api/v1/seasons/{seasonId}/read-teams');
  const add = browserApi.useMutation('post', '/api/v1/seasons/{seasonId}/teams');
  const params = { path: { seasonId } };

  function wordsOf({ line, text, code }: TeamProblem): string {
    switch (code) {
      case 'group_unknown':
        return t('groupUnknown', { line, text });
      case 'group_missing':
        return t('groupMissing', { line, text });
      case 'group_full':
        return t('groupFull', { line, text });
      case 'team_twice':
        return t('teamTwice', { line, text });
      case 'name_too_long':
        return list('nameTooLong', { line, text });
    }
  }

  return (
    <PasteList
      label={t('label')}
      hint={groups.some((group) => group.name !== null) ? t('hintGroups') : t('hint')}
      nothing={t('nothing')}
      read={(text) => read.mutateAsync({ params, body: { text } })}
      outcomeOf={({ teams, problems }) => ({
        problems: problems.map(wordsOf),
        understood: teams.length === 0 ? null : <TeamsByGroup teams={teams} groups={groups} />,
        ready: t('ready', { count: teams.length }),
        save: t('save', { count: teams.length }),
      })}
      save={async ({ teams }) => {
        await add.mutateAsync({
          params,
          body: { teams: teams.map(({ groupId, names }) => ({ groupId, names })) },
        });
        router.push(`/data/${seasonId}`);
        router.refresh();
      }}
      refusalOf={(error) => (problemCode(error) === 'team.exists' ? t('taken') : undefined)}
    />
  );
}

interface TeamsByGroupProps {
  readonly teams: TeamsReading['teams'];
  readonly groups: readonly Group[];
}

function TeamsByGroup({ teams, groups }: TeamsByGroupProps) {
  const t = useTranslations('teamList');
  const season = useTranslations('season');
  const locale = useLocale();
  const places = [
    ...groups.map(({ id, name }) => ({
      id,
      title: name === null ? null : <h3>{season('group', { name })}</h3>,
    })),
    { id: null, title: null },
  ].filter((place) => teams.some((team) => team.groupId === place.id));

  return (
    <>
      {teams.every((team) => team.country) ? null : <p>{t('unknownHint')}</p>}
      <div className={styles.groups}>
        {places.map(({ id, title }) => (
          <Card key={id} title={title}>
            <List>
              {teams
                .filter((team) => team.groupId === id)
                .map(({ names, country }) => (
                  <ListRow
                    key={names.en}
                    title={names[locale]}
                    detail={
                      country ? (
                        otherNameOf(names, locale)
                      ) : (
                        <Pill tone="warning">{t('unknown')}</Pill>
                      )
                    }
                  />
                ))}
            </List>
          </Card>
        ))}
      </div>
    </>
  );
}
