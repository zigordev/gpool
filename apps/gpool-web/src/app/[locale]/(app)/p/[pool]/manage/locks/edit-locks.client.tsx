'use client';

import { Alert, Button, RadioCard, RadioGroup, TextField } from '@zigordev/ui';
import { useLocale, useTimeZone, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useRouter } from '../../../../../../../i18n/navigation.ts';
import { fieldCode } from '../../../../../../../lib/api-problems.ts';
import { browserApi } from '../../../../../../../lib/browser-api.ts';
import { registerChoice } from '../../../../../../../lib/early-choice.client.ts';
import { useEarlyPress } from '../../../../../../../lib/early-press.client.ts';
import { useFieldError } from '../../../../../../../lib/field-errors.ts';
import { lockFields, zodResolver } from '../../../../../../../lib/forms.ts';
import { latestWallClock, momentOf, wallClockOf } from '../../../../../../../lib/kick-offs.ts';
import { type Pool, poolPath } from '../../../../../../../lib/pools.ts';
import { ownTimeZone, zoneName } from '../../../../../../../lib/time-zone.ts';
import forms from '../../../../../forms.module.css';
import styles from './locks.module.css';

export interface EditLocksProps {
  readonly pool: Pick<Pool, 'id' | 'shortId' | 'picksLock'>;
}

export function EditLocks({ pool }: EditLocksProps) {
  const { picksLock } = pool;
  const timeZone = useTimeZone() ?? 'UTC';
  const t = useTranslations('locks');
  const fieldError = useFieldError();
  const locale = useLocale();
  const router = useRouter();
  const update = browserApi.useMutation('patch', '/api/v1/pools/{poolId}');
  const now = {
    at: picksLock.at,
    date: picksLock.at === 'date' ? wallClockOf(picksLock.date, timeZone) : '',
  };
  const [starting] = useState(now);
  const [failure, setFailure] = useState<string | null>(null);
  const form = useForm({
    resolver: zodResolver(lockFields),
    values: now,
    resetOptions: { keepDirtyValues: true },
  });
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = form;
  const choices = [
    { at: 'kick_off', label: t('kickOff'), detail: t('kickOffText') },
    { at: 'round_start', label: t('roundStart'), detail: t('roundStartText') },
    { at: 'date', label: t('date'), detail: t('dateText') },
  ] as const;

  const saveBy = (clock: string) =>
    handleSubmit(async ({ at, date }) => {
      setFailure(null);
      const isNew = at !== now.at || (at === 'date' && date !== now.date);
      try {
        if (isNew) {
          const chosen = at === 'date' ? { at, date: momentOf(date, clock) } : { at };
          const params = { path: { poolId: pool.id } };
          await update.mutateAsync({ params, body: { picksLock: chosen } });
        }
        router.push(poolPath(pool.shortId, '/rules'));
        router.refresh();
      } catch (error) {
        if (fieldCode(error) === 'date_passed') {
          setError('date', { message: 'date-passed' }, { shouldFocus: true });
        } else {
          setFailure(t('failed'));
        }
      }
    });
  const early = useEarlyPress(form, saveBy(ownTimeZone()));

  return (
    <form
      className={`${forms.form} ${styles.locks}`}
      action={early}
      onSubmit={saveBy(timeZone)}
      noValidate
    >
      <RadioGroup label={t('group')}>
        {choices.map(({ at, label, detail }) => (
          <RadioCard
            key={at}
            value={at}
            defaultChecked={at === starting.at}
            {...registerChoice(form, 'at')}
          >
            {label}
            <span className={forms.detail}>{detail}</span>
          </RadioCard>
        ))}
      </RadioGroup>
      <div className={styles.date}>
        <TextField
          label={t('dateLabel')}
          description={t('dateHint', { zone: zoneName(timeZone, locale) })}
          type="datetime-local"
          max={latestWallClock}
          error={fieldError(errors.date?.message)}
          defaultValue={starting.date}
          {...register('date')}
        />
      </div>
      <Button type="submit" loading={isSubmitting}>
        {t('save')}
      </Button>
      {failure === null ? null : <Alert tone="danger">{failure}</Alert>}
    </form>
  );
}
