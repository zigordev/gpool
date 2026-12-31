'use client';

import { Card, Pill, Select } from '@zigordev/ui';
import { useLocale, useTimeZone, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useRouter } from '../../../../../../../i18n/navigation.ts';
import { problemCode } from '../../../../../../../lib/api-problems.ts';
import { browserApi } from '../../../../../../../lib/browser-api.ts';
import type { MatchesReading, MatchProblem, Team } from '../../../../../../../lib/seasons.ts';
import {
  type Offset,
  offsetName,
  offsets,
  ownTimeZone,
  zoneName,
} from '../../../../../../../lib/time-zone.ts';
import styles from '../../../data.module.css';
import { MatchList } from '../../../match-list.tsx';
import { PasteList } from '../../../paste-list.client.tsx';

export interface AddMatchesProps {
  readonly seasonId: string;
  readonly teams: readonly Pick<Team, 'id' | 'names'>[];
  readonly rounds: readonly { readonly id: string; readonly name: string }[];
}

const own = 'own';

export function AddMatches({ seasonId, teams, rounds }: AddMatchesProps) {
  const t = useTranslations('matchList');
  const locale = useLocale();
  const router = useRouter();
  const ownZone = useTimeZone() ?? 'UTC';
  const [chosen, setChosen] = useState<Offset | typeof own>(own);
  const read = browserApi.useMutation('post', '/api/v1/seasons/{seasonId}/read-matches');
  const saveAll = browserApi.useMutation('post', '/api/v1/seasons/{seasonId}/save-matches');
  const params = { path: { seasonId } };
  const ownName = zoneName(ownZone, locale);

  function wordsOf({ line, text, code }: MatchProblem): string {
    switch (code) {
      case 'team_unknown':
        return t('teamUnknown', { line, text });
      case 'date_unknown':
        return t('dateUnknown', { line, text });
      case 'date_missing':
        return t('dateMissing', { line, text });
      case 'time_missing':
        return t('timeMissing', { line, text });
      case 'round_unknown':
        return t('roundUnknown', { line, text });
      case 'round_full':
        return t('roundFull', { line, text });
      case 'groups_differ':
        return t('groupsDiffer', { line, text });
      case 'team_busy':
        return t('teamBusy', { line, text });
      case 'teams_met':
        return t('teamsMet', { line, text });
    }
  }

  function understoodOf({ matches, unchanged, timeZoneUsed }: MatchesReading) {
    const teamOf = (id: string | null) => teams.find((team) => team.id === id) ?? null;
    const listed = matches.map((match, at) => ({
      ...match,
      id: `${at}`,
      homeTeam: teamOf(match.homeTeamId),
      awayTeam: teamOf(match.awayTeamId),
    }));
    return (
      <div className={styles.reading}>
        <p>
          {t('shownIn', { zone: ownName })}
          {timeZoneUsed
            ? ` ${t('readIn', { zone: chosen === own ? ownName : offsetName(chosen) })}`
            : null}
        </p>
        {rounds.map(({ id, name }) => {
          const its = listed.filter(({ roundId }) => roundId === id);
          return its.length === 0 ? null : (
            <Card key={id} title={<h3>{name}</h3>} end={its.length}>
              <MatchList
                matches={its}
                withYear
                endOf={({ matchId }) =>
                  matchId === null ? null : <Pill tone="accent">{t('changed')}</Pill>
                }
              />
            </Card>
          );
        })}
        {unchanged === 0 ? null : <p>{t('unchanged', { count: unchanged })}</p>}
      </div>
    );
  }

  return (
    <PasteList<MatchesReading>
      label={t('label')}
      hint={t('hint')}
      nothing={t('nothing')}
      maxLength={50_000}
      fields={(onChange) => (
        <Select
          label={t('timeZone')}
          description={t('timeZoneHint')}
          options={[
            { value: own, label: t('ownZone', { zone: ownName }) },
            ...offsets.map((offset) => ({ value: offset, label: offsetName(offset) })),
          ]}
          value={chosen}
          onValueChange={(zone) => {
            setChosen(zone ?? own);
            onChange();
          }}
        />
      )}
      read={(text) =>
        read.mutateAsync({
          params,
          body: { text, timeZone: chosen === own ? ownTimeZone() : chosen },
        })
      }
      outcomeOf={(reading) => {
        const { matches, unchanged, problems } = reading;
        const isKnown = matches.length === 0 && problems.length === 0 && unchanged > 0;
        return {
          problems: problems.map(wordsOf),
          understood: matches.length === 0 ? null : understoodOf(reading),
          ready: t('ready', { count: matches.length }),
          save: t('save', { count: matches.length }),
          done: isKnown ? t('known', { count: unchanged }) : undefined,
        };
      }}
      save={async ({ matches }) => {
        await saveAll.mutateAsync({ params, body: { matches } });
        router.push(`/data/${seasonId}`);
        router.refresh();
      }}
      refusalOf={(error) =>
        /^(?:match\.|request\.invalid$)/.test(problemCode(error) ?? '') ? t('taken') : undefined
      }
    />
  );
}
