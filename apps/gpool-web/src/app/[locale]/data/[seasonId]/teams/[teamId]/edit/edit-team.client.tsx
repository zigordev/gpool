'use client';

import { Alert, Button, Select, TextField } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useRouter } from '../../../../../../../i18n/navigation.ts';
import { problemCode } from '../../../../../../../lib/api-problems.ts';
import { browserApi } from '../../../../../../../lib/browser-api.ts';
import { useFieldError } from '../../../../../../../lib/field-errors.ts';
import { teamFields, zodResolver } from '../../../../../../../lib/forms.ts';
import { type Group, longest, type Team, teamPath } from '../../../../../../../lib/seasons.ts';
import styles from '../../../../../forms.module.css';
import { AskFirst } from '../../../../ask-first.client.tsx';

export interface EditTeamProps {
  readonly seasonId: string;
  readonly team: Pick<Team, 'id' | 'groupId' | 'names'>;
  readonly groups: readonly Group[];
}

export function EditTeam({ seasonId, team, groups }: EditTeamProps) {
  const t = useTranslations('team');
  const season = useTranslations('season');
  const fieldError = useFieldError();
  const router = useRouter();
  const update = browserApi.useMutation('patch', '/api/v1/teams/{teamId}');
  const [groupId, setGroupId] = useState(team.groupId);
  const [failed, setFailed] = useState(false);
  const starting = { nameEn: team.names.en, nameEs: team.names.es };
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(teamFields), defaultValues: starting });
  const choices = groups.flatMap(({ id, name }) =>
    name === null ? [] : [{ value: id, label: season('group', { name }) }]
  );

  const save = handleSubmit(async ({ nameEn, nameEs }) => {
    setFailed(false);
    try {
      await update.mutateAsync({
        params: { path: { teamId: team.id } },
        body: {
          names: { en: nameEn, es: nameEs },
          ...(groupId === team.groupId ? {} : { groupId }),
        },
      });
      router.push(teamPath(seasonId, team.id));
      router.refresh();
    } catch (error) {
      if (problemCode(error) === 'team.exists') {
        setError('nameEn', { message: 'team-exists' }, { shouldFocus: true });
      } else {
        setFailed(true);
      }
    }
  });

  return (
    <form className={styles.form} onSubmit={save} noValidate>
      <TextField
        label={t('nameEn')}
        maxLength={longest.team}
        autoComplete="off"
        error={fieldError(errors.nameEn?.message)}
        defaultValue={starting.nameEn}
        {...register('nameEn')}
      />
      <TextField
        label={t('nameEs')}
        maxLength={longest.team}
        autoComplete="off"
        error={fieldError(errors.nameEs?.message)}
        defaultValue={starting.nameEs}
        {...register('nameEs')}
      />
      {choices.length === 0 ? null : (
        <Select label={t('group')} options={choices} value={groupId} onValueChange={setGroupId} />
      )}
      <Button type="submit" loading={isSubmitting}>
        {t('save')}
      </Button>
      {failed ? <Alert tone="danger">{t('failed')}</Alert> : null}
    </form>
  );
}

export interface RemoveTeamProps {
  readonly seasonId: string;
  readonly teamId: string;
  readonly name: string;
}

export function RemoveTeam({ seasonId, teamId, name }: RemoveTeamProps) {
  const t = useTranslations('team');
  const router = useRouter();
  const remove = browserApi.useMutation('delete', '/api/v1/teams/{teamId}');

  async function removeIt() {
    await remove.mutateAsync({ params: { path: { teamId } } });
    router.push(`/data/${seasonId}`);
    router.refresh();
  }

  return (
    <AskFirst
      texts={{
        start: t('remove'),
        question: t('removeQuestion', { team: name }),
        confirm: t('removeForGood'),
        keep: t('keep'),
        failed: t('removeFailed'),
      }}
      onConfirm={removeIt}
    />
  );
}
