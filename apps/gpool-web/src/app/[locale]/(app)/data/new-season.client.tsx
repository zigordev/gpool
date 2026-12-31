'use client';

import { Alert, Button, Checkbox, RadioCard, RadioGroup, TextField } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useRouter } from '../../../../i18n/navigation.ts';
import { problemCode } from '../../../../lib/api-problems.ts';
import { browserApi } from '../../../../lib/browser-api.ts';
import { registerChoice } from '../../../../lib/early-choice.client.ts';
import { useEarlyPress } from '../../../../lib/early-press.client.ts';
import { useFieldError } from '../../../../lib/field-errors.ts';
import { newSeasonFields, zodResolver } from '../../../../lib/forms.ts';
import { longest, type Season, type Size, sizes } from '../../../../lib/seasons.ts';
import styles from '../../forms.module.css';

export interface Start {
  readonly competition: Season['competition'];
  readonly size: Size | undefined;
  readonly thirdPlace: boolean;
}

export interface NewSeasonProps {
  readonly start?: Start | undefined;
}

export function NewSeason({ start }: NewSeasonProps) {
  const t = useTranslations('seasonForm');
  const fieldError = useFieldError();
  const router = useRouter();
  const create = browserApi.useMutation('post', '/api/v1/seasons');
  const [failed, setFailed] = useState(false);
  const starting = {
    nameEn: start?.competition.names.en ?? '',
    nameEs: start?.competition.names.es ?? '',
    season: '',
    teams: start?.size ?? '24',
    thirdPlace: start?.thirdPlace ?? false,
  };
  const form = useForm({ resolver: zodResolver(newSeasonFields), defaultValues: starting });
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = form;
  const choices: readonly { readonly size: Size; readonly text: string }[] = [
    { size: '16', text: t('teams16') },
    { size: '24', text: t('teams24') },
    { size: '32', text: t('teams32') },
    { size: '48', text: t('teams48') },
  ];

  const save = handleSubmit(async ({ nameEn, nameEs, season, teams, thirdPlace }) => {
    setFailed(false);
    try {
      const created = await create.mutateAsync({
        body: {
          ...(start === undefined
            ? { competitionNames: { en: nameEn, es: nameEs } }
            : { competitionId: start.competition.id }),
          name: season,
          format: { teams: sizes[teams], thirdPlace },
        },
      });
      router.push(`/data/${created.id}`);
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
      {start === undefined ? (
        <>
          <TextField
            label={t('nameEn')}
            description={t('nameEnHint')}
            maxLength={longest.competition}
            autoComplete="off"
            error={fieldError(errors.nameEn?.message)}
            {...register('nameEn')}
          />
          <TextField
            label={t('nameEs')}
            description={t('nameEsHint')}
            maxLength={longest.competition}
            autoComplete="off"
            error={fieldError(errors.nameEs?.message)}
            {...register('nameEs')}
          />
        </>
      ) : null}
      <TextField
        label={t('season')}
        description={t('seasonHint')}
        maxLength={longest.season}
        autoComplete="off"
        error={fieldError(errors.season?.message)}
        {...register('season')}
      />
      <RadioGroup label={t('teams')}>
        {choices.map(({ size, text }) => (
          <RadioCard
            key={size}
            value={size}
            defaultChecked={starting.teams === size}
            {...registerChoice(form, 'teams')}
          >
            {text}
          </RadioCard>
        ))}
      </RadioGroup>
      <Checkbox
        label={t('thirdPlace')}
        defaultChecked={starting.thirdPlace}
        {...register('thirdPlace')}
      />
      <Button type="submit" loading={isSubmitting}>
        {t('add')}
      </Button>
      {failed ? <Alert tone="danger">{t('failed')}</Alert> : null}
    </form>
  );
}
