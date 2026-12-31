'use client';

import { Alert, Button, Select, TextField } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useRouter } from '../../../../../../../../../i18n/navigation.ts';
import { problemCode } from '../../../../../../../../../lib/api-problems.ts';
import { browserApi } from '../../../../../../../../../lib/browser-api.ts';
import { useEarlyPress } from '../../../../../../../../../lib/early-press.client.ts';
import { useFieldError } from '../../../../../../../../../lib/field-errors.ts';
import { playerFields, zodResolver } from '../../../../../../../../../lib/forms.ts';
import {
  longest,
  type Player,
  positions,
  teamPath,
} from '../../../../../../../../../lib/seasons.ts';
import styles from '../../../../../../../forms.module.css';
import { AskFirst } from '../../../../../../ask-first.client.tsx';

export interface EditPlayerProps {
  readonly seasonId: string;
  readonly teamId: string;
  readonly player: Player;
}

export function EditPlayer({ seasonId, teamId, player }: EditPlayerProps) {
  const t = useTranslations('player');
  const names = useTranslations('positions');
  const fieldError = useFieldError();
  const router = useRouter();
  const update = browserApi.useMutation('patch', '/api/v1/players/{playerId}');
  const [position, setPosition] = useState(player.position);
  const [failed, setFailed] = useState(false);
  const starting = { name: player.name, shirtNumber: `${player.shirtNumber ?? ''}` };
  const form = useForm({ resolver: zodResolver(playerFields), defaultValues: starting });
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = form;
  const labels = {
    goalkeeper: names('goalkeeper'),
    defender: names('defender'),
    midfielder: names('midfielder'),
    forward: names('forward'),
  };

  const save = handleSubmit(async ({ name, shirtNumber }) => {
    setFailed(false);
    try {
      await update.mutateAsync({
        params: { path: { playerId: player.id } },
        body: { name, position, shirtNumber },
      });
      router.push(teamPath(seasonId, teamId));
      router.refresh();
    } catch (error) {
      const code = problemCode(error);
      if (code === 'player.exists') {
        setError('name', { message: 'player-exists' }, { shouldFocus: true });
      } else if (code === 'player.number_taken') {
        setError('shirtNumber', { message: 'number-taken' }, { shouldFocus: true });
      } else {
        setFailed(true);
      }
    }
  });
  const early = useEarlyPress(form, save);

  return (
    <form className={styles.form} action={early} onSubmit={save} noValidate>
      <TextField
        label={t('name')}
        maxLength={longest.player}
        autoComplete="off"
        error={fieldError(errors.name?.message)}
        defaultValue={starting.name}
        {...register('name')}
      />
      <Select
        label={t('position')}
        options={positions.map((value) => ({ value, label: labels[value] }))}
        value={position}
        onValueChange={(chosen) => setPosition(chosen ?? player.position)}
      />
      <TextField
        label={t('shirtNumber')}
        description={t('shirtNumberHint')}
        inputMode="numeric"
        maxLength={2}
        autoComplete="off"
        error={fieldError(errors.shirtNumber?.message)}
        defaultValue={starting.shirtNumber}
        {...register('shirtNumber')}
      />
      <Button type="submit" loading={isSubmitting}>
        {t('save')}
      </Button>
      {failed ? <Alert tone="danger">{t('failed')}</Alert> : null}
    </form>
  );
}

export interface RemovePlayerProps extends EditPlayerProps {
  readonly teamName: string;
}

export function RemovePlayer({ seasonId, teamId, player, teamName }: RemovePlayerProps) {
  const t = useTranslations('player');
  const router = useRouter();
  const remove = browserApi.useMutation('delete', '/api/v1/players/{playerId}');

  async function removeThem() {
    await remove.mutateAsync({ params: { path: { playerId: player.id } } });
    router.push(teamPath(seasonId, teamId));
    router.refresh();
  }

  return (
    <AskFirst
      texts={{
        start: t('remove'),
        question: t('removeQuestion', { player: player.name, team: teamName }),
        confirm: t('removeForGood'),
        keep: t('keep'),
        failed: t('removeFailed'),
      }}
      onConfirm={removeThem}
      refusalOf={(error) =>
        problemCode(error) === 'player.in_results' ? t('inResults') : undefined
      }
    />
  );
}
