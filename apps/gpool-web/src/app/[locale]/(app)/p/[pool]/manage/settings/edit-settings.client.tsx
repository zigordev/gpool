'use client';

import {
  Alert,
  Button,
  Card,
  List,
  ListRow,
  NumberStepper,
  TextArea,
  TextField,
} from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useRouter } from '../../../../../../../i18n/navigation.ts';
import { problemCode } from '../../../../../../../lib/api-problems.ts';
import { browserApi } from '../../../../../../../lib/browser-api.ts';
import { useEarlyPress } from '../../../../../../../lib/early-press.client.ts';
import { useFieldError } from '../../../../../../../lib/field-errors.ts';
import { settingsFields, zodResolver } from '../../../../../../../lib/forms.ts';
import {
  longestNote,
  longestPoolName,
  mostPeople,
  type Pool,
  poolPath,
} from '../../../../../../../lib/pools.ts';
import styles from '../../../../../forms.module.css';

export interface EditSettingsProps {
  readonly pool: Pick<Pool, 'id' | 'shortId' | 'name' | 'memberLimit'> & { readonly note: string };
  readonly least: number;
}

export function EditSettings({ pool, least }: EditSettingsProps) {
  const t = useTranslations('settings');
  const poolForm = useTranslations('poolForm');
  const fieldError = useFieldError();
  const router = useRouter();
  const update = browserApi.useMutation('patch', '/api/v1/pools/{poolId}');
  const [starting] = useState({ name: pool.name, note: pool.note });
  const [chosenLimit, setChosenLimit] = useState<number>();
  const [failure, setFailure] = useState<string | null>(null);
  const form = useForm({
    resolver: zodResolver(settingsFields),
    values: { name: pool.name, note: pool.note },
    resetOptions: { keepDirtyValues: true },
  });
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = form;
  const memberLimit = chosenLimit ?? pool.memberLimit;

  const save = handleSubmit(async ({ name, note }) => {
    setFailure(null);
    const changes = {
      ...(name === pool.name ? {} : { name }),
      ...(memberLimit === pool.memberLimit ? {} : { memberLimit }),
      ...(note === pool.note ? {} : { note: note === '' ? null : note }),
    };
    try {
      if (Object.keys(changes).length > 0) {
        await update.mutateAsync({ params: { path: { poolId: pool.id } }, body: changes });
      }
      router.push(poolPath(pool.shortId));
    } catch (error) {
      setFailure(problemCode(error) === 'pool.limit_too_low' ? t('limitTooLow') : t('failed'));
    }
    router.refresh();
  });
  const early = useEarlyPress(form, save);

  return (
    <form className={styles.form} action={early} onSubmit={save} noValidate>
      <TextField
        label={poolForm('name')}
        maxLength={longestPoolName}
        autoComplete="off"
        error={fieldError(errors.name?.message)}
        defaultValue={starting.name}
        {...register('name')}
      />
      <Card>
        <List>
          <ListRow
            title={t('limit')}
            detail={t('limitHint', { least, most: mostPeople })}
            end={
              <NumberStepper
                label={t('limit')}
                incrementLabel={t('raise')}
                decrementLabel={t('lower')}
                placeholder={String(mostPeople)}
                min={least}
                max={mostPeople}
                value={memberLimit}
                onValueChange={(given) => setChosenLimit(given ?? mostPeople)}
              />
            }
          />
        </List>
      </Card>
      <TextArea
        label={t('note')}
        description={t('noteHint')}
        rows={4}
        maxLength={longestNote}
        error={fieldError(errors.note?.message)}
        defaultValue={starting.note}
        {...register('note')}
      />
      <Button type="submit" loading={isSubmitting}>
        {t('save')}
      </Button>
      {failure === null ? null : <Alert tone="danger">{failure}</Alert>}
    </form>
  );
}
