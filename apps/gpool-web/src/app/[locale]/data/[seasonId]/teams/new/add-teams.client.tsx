'use client';

import { Alert, Button, Card, List, ListRow, PageSection, Pill, TextArea } from '@zigordev/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useRouter } from '../../../../../../i18n/navigation.ts';
import { problemCode } from '../../../../../../lib/api-problems.ts';
import { browserApi } from '../../../../../../lib/browser-api.ts';
import { useFieldError } from '../../../../../../lib/field-errors.ts';
import { teamListFields, zodResolver } from '../../../../../../lib/forms.ts';
import {
  type Group,
  type LineProblem,
  otherNameOf,
  type TeamsReading,
} from '../../../../../../lib/seasons.ts';
import forms from '../../../../forms.module.css';
import styles from '../../../data.module.css';

export interface AddTeamsProps {
  readonly seasonId: string;
  readonly groups: readonly Group[];
}

type Failure = 'check' | 'save' | 'taken';

export function AddTeams({ seasonId, groups }: AddTeamsProps) {
  const t = useTranslations('teamList');
  const fieldError = useFieldError();
  const router = useRouter();
  const read = browserApi.useMutation('post', '/api/v1/seasons/{seasonId}/read-teams');
  const add = browserApi.useMutation('post', '/api/v1/seasons/{seasonId}/teams');
  const [reading, setReading] = useState<TeamsReading | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(teamListFields), defaultValues: { text: '' } });
  const params = { path: { seasonId } };
  const failures: Readonly<Record<Failure, string>> = {
    check: t('failed'),
    save: t('saveFailed'),
    taken: t('taken'),
  };

  const check = handleSubmit(async ({ text }) => {
    setFailure(null);
    try {
      setReading(await read.mutateAsync({ params, body: { text } }));
    } catch {
      setReading(null);
      setFailure('check');
    }
  });

  async function save(teams: TeamsReading['teams']) {
    setFailure(null);
    try {
      await add.mutateAsync({
        params,
        body: { teams: teams.map(({ groupId, names }) => ({ groupId, names })) },
      });
      router.push(`/data/${seasonId}`);
      router.refresh();
    } catch (error) {
      setFailure(problemCode(error) === 'team.exists' ? 'taken' : 'save');
    }
  }

  return (
    <>
      <form className={forms.form} onSubmit={check} noValidate>
        <TextArea
          label={t('label')}
          description={groups.some((group) => group.name !== null) ? t('hintGroups') : t('hint')}
          rows={10}
          maxLength={10_000}
          autoComplete="off"
          spellCheck={false}
          error={fieldError(errors.text?.message)}
          {...register('text', { onChange: () => setReading(null) })}
        />
        <Button type="submit" variant={reading === null ? 'solid' : 'soft'} loading={isSubmitting}>
          {t('check')}
        </Button>
      </form>
      {reading === null ? null : (
        <Reading
          reading={reading}
          groups={groups}
          saving={add.isPending}
          onSave={() => save(reading.teams)}
        />
      )}
      {failure === null ? null : <Alert tone="danger">{failures[failure]}</Alert>}
    </>
  );
}

interface ReadingProps {
  readonly reading: TeamsReading;
  readonly groups: readonly Group[];
  readonly saving: boolean;
  readonly onSave: () => void;
}

function Reading({ reading, groups, saving, onSave }: ReadingProps) {
  const t = useTranslations('teamList');
  const season = useTranslations('season');
  const locale = useLocale();
  const { teams, problems } = reading;
  const places = [
    ...groups.map(({ id, name }) => ({
      id,
      title: name === null ? null : <h3>{season('group', { name })}</h3>,
    })),
    { id: null, title: null },
  ].filter((place) => teams.some((team) => team.groupId === place.id));

  function textOf({ line, text, code }: LineProblem): string {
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
        return t('nameTooLong', { line, text });
    }
  }

  if (teams.length === 0 && problems.length === 0) {
    return <Alert tone="warning">{t('nothing')}</Alert>;
  }
  return (
    <div className={styles.reading}>
      {problems.length === 0 ? (
        <Alert tone="success">{t('ready', { count: teams.length })}</Alert>
      ) : (
        <Alert tone="warning" title={t('problems', { count: problems.length })}>
          <ul className={styles.problems}>
            {problems.map((problem) => (
              <li key={`${problem.line} ${problem.code} ${problem.text}`}>{textOf(problem)}</li>
            ))}
          </ul>
        </Alert>
      )}
      {teams.length === 0 ? null : (
        <PageSection title={t('understood')}>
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
        </PageSection>
      )}
      {problems.length === 0 ? (
        <Button onClick={onSave} loading={saving}>
          {t('save', { count: teams.length })}
        </Button>
      ) : null}
    </div>
  );
}
