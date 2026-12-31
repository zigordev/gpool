'use client';

import { Button, TextField } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { useRouter } from '../../../../../i18n/navigation.ts';
import { useFieldError } from '../../../../../lib/field-errors.ts';
import { inviteFields, zodResolver } from '../../../../../lib/forms.ts';
import { joinPath } from '../../../../../lib/pools.ts';
import styles from '../../../forms.module.css';

export function EnterCode() {
  const t = useTranslations('join');
  const fieldError = useFieldError();
  const router = useRouter();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(inviteFields), defaultValues: { code: '' } });

  const open = handleSubmit(({ code }) => router.push(joinPath(code)));

  return (
    <form className={styles.form} onSubmit={open} noValidate>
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
