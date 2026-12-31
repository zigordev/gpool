'use client';

import { Button, TextField } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { useRouter } from '../../../../../i18n/navigation.ts';
import { useEarlyPress } from '../../../../../lib/early-press.client.ts';
import { useFieldError } from '../../../../../lib/field-errors.ts';
import { inviteFields, zodResolver } from '../../../../../lib/forms.ts';
import { joinPath } from '../../../../../lib/pools.ts';
import styles from '../../../forms.module.css';

export function EnterCode() {
  const t = useTranslations('join');
  const fieldError = useFieldError();
  const router = useRouter();
  const form = useForm({ resolver: zodResolver(inviteFields), defaultValues: { code: '' } });
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = form;

  const open = handleSubmit(({ code }) => router.push(joinPath(code)));
  const early = useEarlyPress(form, open);

  return (
    <form className={styles.form} action={early} onSubmit={open} noValidate>
      <TextField
        label={t('code')}
        description={t('hint')}
        autoComplete="off"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        error={fieldError(errors.code?.message)}
        {...register('code')}
      />
      <Button type="submit">{t('go')}</Button>
    </form>
  );
}
