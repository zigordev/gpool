'use client';

import { Alert, Button, RadioCard, RadioGroup, TextField } from '@zigordev/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useRouter } from '../../../../../i18n/navigation.ts';
import { problemCode } from '../../../../../lib/api-problems.ts';
import { browserApi } from '../../../../../lib/browser-api.ts';
import { registerChoice } from '../../../../../lib/early-choice.client.ts';
import { useEarlyPress } from '../../../../../lib/early-press.client.ts';
import { useFieldError } from '../../../../../lib/field-errors.ts';
import { poolFields, zodResolver } from '../../../../../lib/forms.ts';
import {
  longestPoolName,
  type OpenSeason,
  poolPath,
  type RuleSet,
  rulesFor,
} from '../../../../../lib/pools.ts';
import { titleOf } from '../../../../../lib/seasons.ts';
import styles from '../../../forms.module.css';
import { useRuleSetName } from '../../rule-lines.ts';
import { RulesInShort } from '../../rules-in-short.tsx';

export interface MakePoolProps {
  readonly seasons: readonly Pick<OpenSeason, 'id' | 'name' | 'competition' | 'games'>[];
  readonly ruleSets: readonly RuleSet[];
}

export function MakePool({ seasons, ruleSets }: MakePoolProps) {
  const t = useTranslations('poolForm');
  const nameOf = useRuleSetName();
  const locale = useLocale();
  const fieldError = useFieldError();
  const router = useRouter();
  const create = browserApi.useMutation('post', '/api/v1/pools');
  const [failure, setFailure] = useState<string | null>(null);
  const [starting] = useState({
    name: '',
    seasonId: seasons[0]?.id ?? '',
    ruleSet: ruleSets[0]?.id ?? 'classic',
  });
  const form = useForm({ resolver: zodResolver(poolFields), defaultValues: starting });
  const {
    register,
    watch,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = form;
  const chosen = watch('seasonId');
  const { games } = seasons.find(({ id }) => id === chosen) ?? { games: [] };

  const make = handleSubmit(async (body) => {
    setFailure(null);
    try {
      const pool = await create.mutateAsync({ body });
      router.push(poolPath(pool.shortId));
      router.refresh();
    } catch (error) {
      const code = problemCode(error);
      if (code === 'request.invalid') {
        setFailure(t('closed'));
        router.refresh();
      } else {
        setFailure(code === 'pool.too_many' ? t('tooMany') : t('failed'));
      }
    }
  });
  const early = useEarlyPress(form, make);

  return (
    <form className={styles.form} action={early} onSubmit={make} noValidate>
      <TextField
        label={t('name')}
        description={t('nameHint')}
        maxLength={longestPoolName}
        autoComplete="off"
        error={fieldError(errors.name?.message)}
        {...register('name')}
      />
      <RadioGroup label={t('competition')}>
        {seasons.map((season) => (
          <RadioCard
            key={season.id}
            value={season.id}
            defaultChecked={season.id === starting.seasonId}
            {...registerChoice(form, 'seasonId')}
          >
            {titleOf(season, locale)}
          </RadioCard>
        ))}
      </RadioGroup>
      <RadioGroup label={t('rules')}>
        {ruleSets.map(({ id, rules }) => (
          <RadioCard
            key={id}
            value={id}
            defaultChecked={id === starting.ruleSet}
            {...registerChoice(form, 'ruleSet')}
          >
            {nameOf(id)}
            <span className={styles.detail}>
              <RulesInShort rules={rulesFor(rules, { games })} />
            </span>
          </RadioCard>
        ))}
      </RadioGroup>
      <Button type="submit" loading={isSubmitting}>
        {t('make')}
      </Button>
      {failure === null ? null : <Alert tone="danger">{failure}</Alert>}
    </form>
  );
}
