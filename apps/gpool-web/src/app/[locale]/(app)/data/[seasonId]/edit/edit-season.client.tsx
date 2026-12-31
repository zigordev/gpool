'use client';

import { Alert, Button, TextField } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useRouter } from '../../../../../../i18n/navigation.ts';
import { problemCode } from '../../../../../../lib/api-problems.ts';
import { browserApi } from '../../../../../../lib/browser-api.ts';
import { useEarlyPress } from '../../../../../../lib/early-press.client.ts';
import { useFieldError } from '../../../../../../lib/field-errors.ts';
import { seasonNamesFields, zodResolver } from '../../../../../../lib/forms.ts';
import { longest, type Names } from '../../../../../../lib/seasons.ts';
import styles from '../../../../forms.module.css';
import { AskFirst } from '../../../ask-first.client.tsx';

export interface EditSeasonProps {
  readonly id: string;
  readonly name: string;
  readonly names: Names;
}

export function EditSeason({ id, name, names }: EditSeasonProps) {
  const t = useTranslations('seasonForm');
  const fieldError = useFieldError();
  const router = useRouter();
  const update = browserApi.useMutation('patch', '/api/v1/seasons/{seasonId}');
  const [failed, setFailed] = useState(false);
  const starting = { nameEn: names.en, nameEs: names.es, season: name };
  const form = useForm({ resolver: zodResolver(seasonNamesFields), defaultValues: starting });
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = form;

  const save = handleSubmit(async ({ nameEn, nameEs, season }) => {
    setFailed(false);
    try {
      await update.mutateAsync({
        params: { path: { seasonId: id } },
        body: { competitionNames: { en: nameEn, es: nameEs }, name: season },
      });
      router.push(`/data/${id}`);
      router.refresh();
    } catch (error) {
      const code = problemCode(error);
      if (code === 'competition.exists') {
        setError('nameEn', { message: 'competition-exists' }, { shouldFocus: true });
      } else if (code === 'season.exists') {
        setError('season', { message: 'season-exists' }, { shouldFocus: true });
      } else {
        setFailed(true);
      }
    }
  });
  const early = useEarlyPress(form, save);

  return (
    <form className={styles.form} action={early} onSubmit={save} noValidate>
      <TextField
        label={t('nameEn')}
        maxLength={longest.competition}
        autoComplete="off"
        error={fieldError(errors.nameEn?.message)}
        defaultValue={starting.nameEn}
        {...register('nameEn')}
      />
      <TextField
        label={t('nameEs')}
        description={t('everySeason')}
        maxLength={longest.competition}
        autoComplete="off"
        error={fieldError(errors.nameEs?.message)}
        defaultValue={starting.nameEs}
        {...register('nameEs')}
      />
      <TextField
        label={t('season')}
        description={t('seasonHint')}
        maxLength={longest.season}
        autoComplete="off"
        error={fieldError(errors.season?.message)}
        defaultValue={starting.season}
        {...register('season')}
      />
      <Button type="submit" loading={isSubmitting}>
        {t('save')}
      </Button>
      {failed ? <Alert tone="danger">{t('failed')}</Alert> : null}
    </form>
  );
}

export interface DeleteSeasonProps {
  readonly id: string;
  readonly title: string;
}

export function DeleteSeason({ id, title }: DeleteSeasonProps) {
  const t = useTranslations('seasonForm');
  const router = useRouter();
  const remove = browserApi.useMutation('delete', '/api/v1/seasons/{seasonId}');

  async function deleteIt() {
    await remove.mutateAsync({ params: { path: { seasonId: id } } });
    router.push('/data');
    router.refresh();
  }

  return (
    <AskFirst
      texts={{
        start: t('delete'),
        question: t('deleteQuestion', { season: title }),
        confirm: t('deleteForGood'),
        keep: t('keep'),
        failed: t('deleteFailed'),
      }}
      onConfirm={deleteIt}
      refusalOf={(error) => (problemCode(error) === 'season.has_pools' ? t('hasPools') : undefined)}
    />
  );
}
