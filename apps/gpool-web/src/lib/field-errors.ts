'use client';

import { useTranslations } from 'next-intl';
import { passwordLength } from './forms.ts';

export type FieldErrorText = (message: string | undefined) => string | undefined;

export function useFieldError(): FieldErrorText {
  const t = useTranslations('fields');
  return (message) => {
    switch (message) {
      case undefined:
        return undefined;
      case 'required':
        return t('required');
      case 'email':
        return t('email');
      case 'password-too-short':
        return t('tooShort', { min: passwordLength.shortest });
      case 'password-too-long':
        return t('tooLong', { max: passwordLength.longest });
      case 'competition-exists':
        return t('competitionExists');
      case 'season-exists':
        return t('seasonExists');
      case 'team-exists':
        return t('teamExists');
      case 'player-exists':
        return t('playerExists');
      case 'number-taken':
        return t('numberTaken');
      case 'shirt-number':
        return t('shirtNumber');
      case 'match-number':
        return t('matchNumber');
      case 'origin':
        return t('origin');
      case 'invite-code':
        return t('inviteCode');
      case 'date-passed':
        return t('datePassed');
      default:
        return t('invalid');
    }
  };
}
