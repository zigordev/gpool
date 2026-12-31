'use client';

import { Alert, Button, PageSection, Select, TextField } from '@zigordev/ui';
import { useLocale, useTimeZone, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useRouter } from '../../../../../../../../i18n/navigation.ts';
import { problemCode } from '../../../../../../../../lib/api-problems.ts';
import { browserApi } from '../../../../../../../../lib/browser-api.ts';
import { useFieldError } from '../../../../../../../../lib/field-errors.ts';
import { matchFields, zodResolver } from '../../../../../../../../lib/forms.ts';
import { latestWallClock, momentOf, wallClockOf } from '../../../../../../../../lib/kick-offs.ts';
import { shortOrigin } from '../../../../../../../../lib/origins.ts';
import { type MatchDetail, matchPath, roundPath } from '../../../../../../../../lib/seasons.ts';
import { zoneName } from '../../../../../../../../lib/time-zone.ts';
import styles from '../../../../../../forms.module.css';
import { AskFirst } from '../../../../../ask-first.client.tsx';
import page from '../../../../../layout.module.css';

export interface EditMatchProps {
  readonly seasonId: string;
  readonly match: Pick<
    MatchDetail,
    | 'id'
    | 'stage'
    | 'number'
    | 'kickOff'
    | 'homeTeam'
    | 'awayTeam'
    | 'homeOrigin'
    | 'awayOrigin'
    | 'pickCount'
    | 'result'
  >;
  readonly teams: readonly { readonly id: string; readonly name: string }[];
}

const open = 'open';

function shownOrigin(sign: string | null): string {
  return sign === null ? '' : shortOrigin(sign);
}

export function EditMatch(props: EditMatchProps) {
  const timeZone = useTimeZone() ?? 'UTC';
  return <EditMatchIn key={timeZone} {...props} timeZone={timeZone} />;
}

function EditMatchIn(props: EditMatchProps & { readonly timeZone: string }) {
  const { seasonId, match, teams, timeZone } = props;
  const t = useTranslations('matchForm');
  const fieldError = useFieldError();
  const locale = useLocale();
  const router = useRouter();
  const update = browserApi.useMutation('patch', '/api/v1/matches/{matchId}');
  const [homeTeamId, setHomeTeamId] = useState(match.homeTeam?.id ?? open);
  const [awayTeamId, setAwayTeamId] = useState(match.awayTeam?.id ?? open);
  const [failure, setFailure] = useState<string | null>(null);
  const teamsBefore = [match.homeTeam?.id, match.awayTeam?.id];
  const hasOthers = [homeTeamId, awayTeamId].some((id) => !teamsBefore.includes(id));
  const isKnockout = match.stage === 'knockout';
  const isPlayed = match.result !== null;
  const starting = {
    kickOff: wallClockOf(match.kickOff, timeZone),
    number: match.number === null ? '' : `${match.number}`,
    homeOrigin: shownOrigin(match.homeOrigin),
    awayOrigin: shownOrigin(match.awayOrigin),
  };
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(matchFields), defaultValues: starting });
  const options = [
    ...(isKnockout ? [{ value: open, label: t('open') }] : []),
    ...teams.map(({ id, name }) => ({ value: id, label: name })),
  ];

  function refusalOf(error: unknown): string {
    switch (problemCode(error)) {
      case 'match.has_result':
        return t('hasResult');
      case 'match.team_missing':
        return t('teamMissing');
      case 'match.groups_differ':
        return t('groupsDiffer');
      case 'match.teams_met':
        return t('teamsMet');
      case 'match.team_busy':
        return t('teamBusy');
      default:
        return t('failed');
    }
  }

  function teamsAndKickOff(kickOff: string) {
    return {
      ...(kickOff === starting.kickOff ? {} : { kickOff: momentOf(kickOff, timeZone) }),
      homeTeamId: homeTeamId === open ? null : homeTeamId,
      awayTeamId: awayTeamId === open ? null : awayTeamId,
    };
  }

  const save = handleSubmit(async ({ kickOff, ...inBracket }) => {
    if (homeTeamId === awayTeamId && homeTeamId !== open) {
      setFailure(t('sameTeam'));
      return;
    }
    setFailure(null);
    try {
      await update.mutateAsync({
        params: { path: { matchId: match.id } },
        body: {
          ...(isPlayed ? {} : teamsAndKickOff(kickOff)),
          ...(isKnockout ? inBracket : {}),
        },
      });
      router.push(matchPath(seasonId, match.id));
      router.refresh();
    } catch (error) {
      setFailure(refusalOf(error));
    }
  });

  return (
    <form className={styles.form} method="post" onSubmit={save} noValidate>
      {isPlayed ? null : (
        <>
          <Select
            label={t('homeTeam')}
            options={options}
            value={homeTeamId}
            onValueChange={(chosen) => setHomeTeamId(chosen ?? open)}
          />
          <Select
            label={t('awayTeam')}
            options={options}
            value={awayTeamId}
            onValueChange={(chosen) => setAwayTeamId(chosen ?? open)}
          />
          {hasOthers && match.pickCount > 0 ? (
            <Alert tone="warning">{t('picksGo', { count: match.pickCount })}</Alert>
          ) : null}
          <TextField
            label={t('kickOff')}
            description={t('kickOffHint', { zone: zoneName(timeZone, locale) })}
            type="datetime-local"
            max={latestWallClock}
            error={fieldError(errors.kickOff?.message)}
            defaultValue={starting.kickOff}
            {...register('kickOff')}
          />
        </>
      )}
      {isKnockout ? (
        <PageSection title={t('bracket')} variant="label">
          <div className={styles.form}>
            <p className={page.hint}>{t('bracketHint')}</p>
            <TextField
              label={t('number')}
              inputMode="numeric"
              autoComplete="off"
              error={fieldError(errors.number?.message)}
              defaultValue={starting.number}
              {...register('number')}
            />
            <TextField
              label={t('homeOrigin')}
              autoComplete="off"
              error={fieldError(errors.homeOrigin?.message)}
              defaultValue={starting.homeOrigin}
              {...register('homeOrigin')}
            />
            <TextField
              label={t('awayOrigin')}
              autoComplete="off"
              error={fieldError(errors.awayOrigin?.message)}
              defaultValue={starting.awayOrigin}
              {...register('awayOrigin')}
            />
          </div>
        </PageSection>
      ) : null}
      <Button type="submit" loading={isSubmitting}>
        {t('save')}
      </Button>
      {failure === null ? null : <Alert tone="danger">{failure}</Alert>}
    </form>
  );
}

export interface RemoveMatchProps {
  readonly seasonId: string;
  readonly roundId: string;
  readonly matchId: string;
  readonly title: string;
  readonly pickCount: number;
}

export function RemoveMatch({ seasonId, roundId, matchId, title, pickCount }: RemoveMatchProps) {
  const t = useTranslations('matchForm');
  const router = useRouter();
  const remove = browserApi.useMutation('delete', '/api/v1/matches/{matchId}');

  async function removeIt() {
    await remove.mutateAsync({ params: { path: { matchId } } });
    router.push(roundPath(seasonId, roundId));
    router.refresh();
  }

  return (
    <AskFirst
      texts={{
        start: t('remove'),
        question: t('removeQuestion', { match: title, count: pickCount }),
        confirm: t('removeForGood'),
        keep: t('keep'),
        failed: t('removeFailed'),
      }}
      onConfirm={removeIt}
      refusalOf={(error) =>
        problemCode(error) === 'match.has_result' ? t('hasResult') : undefined
      }
    />
  );
}
