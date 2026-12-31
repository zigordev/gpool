'use client';

import { Alert, Button, PageSection, TextArea } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { type ReactNode, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useEarlyPress } from '../../../../lib/early-press.client.ts';
import { useFieldError } from '../../../../lib/field-errors.ts';
import { listFields, zodResolver } from '../../../../lib/forms.ts';
import forms from '../../forms.module.css';
import styles from './data.module.css';

export interface Outcome {
  readonly problems: readonly string[];
  readonly understood: ReactNode;
  readonly ready: string;
  readonly save: string;
  readonly done?: string | undefined;
}

export interface PasteListProps<Reading> {
  readonly label: string;
  readonly hint: string;
  readonly nothing: string;
  readonly maxLength?: number;
  readonly fields?: (onChange: () => void) => ReactNode;
  readonly read: (text: string) => Promise<Reading>;
  readonly outcomeOf: (reading: Reading) => Outcome;
  readonly save: (reading: Reading) => Promise<void>;
  readonly refusalOf: (error: unknown) => string | undefined;
}

export function PasteList<Reading>(props: PasteListProps<Reading>) {
  const {
    label,
    hint,
    nothing,
    maxLength = 10_000,
    fields,
    read,
    outcomeOf,
    save,
    refusalOf,
  } = props;
  const t = useTranslations('pasteList');
  const fieldError = useFieldError();
  const [reading, setReading] = useState<{
    readonly of: Reading;
    readonly isCut: boolean;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const form = useForm({ resolver: zodResolver(listFields), defaultValues: { text: '' } });
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = form;

  function forget() {
    setReading(null);
  }

  const check = handleSubmit(async ({ text }) => {
    setFailure(null);
    const isCut = getValues('text').length >= maxLength;
    try {
      setReading({ of: await read(text), isCut });
    } catch {
      setReading(null);
      setFailure(t('failed'));
    }
  });
  const early = useEarlyPress(form, check);

  async function saveAll(understood: Reading) {
    setFailure(null);
    setSaving(true);
    try {
      await save(understood);
    } catch (error) {
      setFailure(refusalOf(error) ?? t('saveFailed'));
      setSaving(false);
    }
  }

  return (
    <>
      <form className={forms.form} action={early} onSubmit={check} noValidate>
        <TextArea
          label={label}
          description={hint}
          rows={10}
          maxLength={maxLength}
          autoComplete="off"
          spellCheck={false}
          error={fieldError(errors.text?.message)}
          {...register('text', { onChange: forget })}
        />
        {fields?.(forget)}
        <Button type="submit" variant={reading === null ? 'solid' : 'soft'} loading={isSubmitting}>
          {t('check')}
        </Button>
      </form>
      {reading?.isCut ? <Alert tone="warning">{t('cut', { count: maxLength })}</Alert> : null}
      {reading === null ? null : (
        <Reading
          {...outcomeOf(reading.of)}
          nothing={nothing}
          saving={saving}
          onSave={() => saveAll(reading.of)}
        />
      )}
      {failure === null ? null : <Alert tone="danger">{failure}</Alert>}
    </>
  );
}

interface ReadingProps extends Outcome {
  readonly nothing: string;
  readonly saving: boolean;
  readonly onSave: () => void;
}

function Reading(props: ReadingProps) {
  const { problems, understood, ready, save, done, nothing, saving, onSave } = props;
  const t = useTranslations('pasteList');
  const isEmpty = understood === null;
  if (done !== undefined) {
    return <Alert tone="success">{done}</Alert>;
  }
  if (isEmpty && problems.length === 0) {
    return <Alert tone="warning">{nothing}</Alert>;
  }
  return (
    <div className={styles.reading}>
      {problems.length === 0 ? (
        <Alert tone="success">{ready}</Alert>
      ) : (
        <Alert tone="warning" title={t('problems', { count: problems.length })}>
          <ul className={styles.problems}>
            {problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </Alert>
      )}
      {isEmpty ? null : <PageSection title={t('understood')}>{understood}</PageSection>}
      {problems.length === 0 ? (
        <Button onClick={onSave} loading={saving}>
          {save}
        </Button>
      ) : null}
    </div>
  );
}
