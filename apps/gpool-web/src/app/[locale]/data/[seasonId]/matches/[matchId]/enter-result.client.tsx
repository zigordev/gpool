'use client';

import { Alert, Button, Card, NumberStepper, Select } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { type FormEvent, useId, useState } from 'react';
import { useRouter } from '../../../../../../i18n/navigation.ts';
import { browserApi } from '../../../../../../lib/browser-api.ts';
import {
  draftOf,
  endings,
  type Goals,
  playedOf,
  type ResultFlaw,
} from '../../../../../../lib/results.ts';
import { type Player, type Result, roundPath, type Stage } from '../../../../../../lib/seasons.ts';
import { AskFirst } from '../../../../ask-first.client.tsx';
import forms from '../../../../forms.module.css';
import styles from '../../../data.module.css';

interface Side {
  readonly name: string;
  readonly players: readonly Pick<Player, 'id' | 'name'>[];
}

interface Place {
  readonly seasonId: string;
  readonly roundId: string;
  readonly matchId: string;
}

export interface EnterResultProps extends Place {
  readonly stage: Stage['kind'];
  readonly result: Result | null;
  readonly home: Side;
  readonly away: Side;
}

const nobody = 'nobody';

export function EnterResult(props: EnterResultProps) {
  const { seasonId, roundId, matchId, stage, result, home, away } = props;
  const t = useTranslations('result');
  const router = useRouter();
  const put = browserApi.useMutation('put', '/api/v1/matches/{matchId}/result');
  const [draft, setDraft] = useState(draftOf(result));
  const [best, setBest] = useState(result?.bestPlayerId ?? nobody);
  const [problem, setProblem] = useState<ResultFlaw | 'failed' | null>(null);
  const [saving, setSaving] = useState(false);
  const isKnockout = stage === 'knockout';
  const { ending, afterNinetyMinutes, afterExtraTime, shootOut } = draft;
  const names = { home: home.name, away: away.name };
  const players = [home, away].flatMap((team) =>
    team.players.map((player) => ({ value: player.id, label: `${player.name} · ${team.name}` }))
  );
  const endingNames = {
    ninety_minutes: t('afterNinety'),
    extra_time: t('afterExtra'),
    shoot_out: t('onPenalties'),
  };

  function change(part: Partial<typeof draft>) {
    setDraft((before) => ({ ...before, ...part }));
  }

  function wordsOf(what: ResultFlaw | 'failed'): string {
    switch (what) {
      case 'goals_missing':
        return t('goalsMissing');
      case 'winner_missing':
        return t('winnerMissing');
      case 'no_extra_time':
        return t('noExtraTime');
      case 'fewer_goals':
        return t('goalsLost');
      case 'no_shoot_out':
        return t('noShootOut');
      case 'shoot_out_level':
        return t('shootOutLevel');
      case 'failed':
        return t('failed');
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const played = playedOf(draft, stage);
    if (typeof played === 'string') {
      setProblem(played);
      return;
    }
    setProblem(null);
    setSaving(true);
    try {
      await put.mutateAsync({
        params: { path: { matchId } },
        body: { ...played, bestPlayerId: best === nobody ? null : best },
      });
      router.push(roundPath(seasonId, roundId));
      router.refresh();
    } catch {
      setProblem('failed');
      setSaving(false);
    }
  }

  return (
    <form className={forms.form} onSubmit={save} noValidate>
      <Card title={<h2>{t('title')}</h2>}>
        <div className={forms.form}>
          <Pair
            names={names}
            goals={afterNinetyMinutes}
            onChange={(goals) => change({ afterNinetyMinutes: goals })}
            {...(isKnockout ? { title: t('afterNinety'), hint: t('afterNinetyHint') } : {})}
          />
          {isKnockout ? (
            <Select
              label={t('ended')}
              options={endings.map((value) => ({ value, label: endingNames[value] }))}
              value={ending}
              onValueChange={(chosen) => change({ ending: chosen ?? ending })}
            />
          ) : null}
          {isKnockout && ending !== 'ninety_minutes' ? (
            <Pair
              title={t('afterExtra')}
              hint={ending === 'extra_time' ? t('afterExtraHint') : t('beforeKicksHint')}
              names={names}
              goals={afterExtraTime ?? afterNinetyMinutes}
              onChange={(goals) => change({ afterExtraTime: goals })}
            />
          ) : null}
          {isKnockout && ending === 'shoot_out' ? (
            <Pair
              title={t('onPenalties')}
              names={names}
              goals={shootOut}
              onChange={(goals) => change({ shootOut: goals })}
              areKicks
            />
          ) : null}
          {players.length === 0 ? (
            <p className={styles.hint}>{t('noPlayers')}</p>
          ) : (
            <Select
              label={t('best')}
              options={[{ value: nobody, label: t('nobody') }, ...players]}
              value={best}
              onValueChange={(chosen) => setBest(chosen ?? nobody)}
            />
          )}
        </div>
      </Card>
      <Button type="submit" loading={saving}>
        {t('save')}
      </Button>
      {problem === null ? null : <Alert tone="danger">{wordsOf(problem)}</Alert>}
    </form>
  );
}

interface PairProps {
  readonly title?: string;
  readonly hint?: string;
  readonly names: { readonly home: string; readonly away: string };
  readonly goals: Goals;
  readonly onChange: (goals: Goals) => void;
  readonly areKicks?: boolean;
}

function Pair({ title, hint, names, goals, onChange, areKicks = false }: PairProps) {
  const t = useTranslations('result');
  const hintId = useId();
  return (
    <fieldset className={styles.pair} aria-describedby={hint === undefined ? undefined : hintId}>
      {title === undefined ? null : <legend>{title}</legend>}
      {hint === undefined ? null : (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      )}
      {(['home', 'away'] as const).map((side) => {
        const team = names[side];
        return (
          <div key={side} className={styles.side}>
            <span>{team}</span>
            <NumberStepper
              label={areKicks ? t('kicks', { team }) : t('goals', { team })}
              incrementLabel={areKicks ? t('moreKicks', { team }) : t('moreGoals', { team })}
              decrementLabel={areKicks ? t('fewerKicks', { team }) : t('fewerGoals', { team })}
              placeholder="–"
              min={0}
              max={99}
              value={goals[side]}
              onValueChange={(count) => onChange({ ...goals, [side]: count })}
            />
          </div>
        );
      })}
    </fieldset>
  );
}

export interface RemoveResultProps extends Place {
  readonly title: string;
}

export function RemoveResult({ seasonId, roundId, matchId, title }: RemoveResultProps) {
  const t = useTranslations('result');
  const router = useRouter();
  const remove = browserApi.useMutation('delete', '/api/v1/matches/{matchId}/result');

  async function removeIt() {
    await remove.mutateAsync({ params: { path: { matchId } } });
    router.push(roundPath(seasonId, roundId));
    router.refresh();
  }

  return (
    <AskFirst
      texts={{
        start: t('remove'),
        question: t('removeQuestion', { match: title }),
        confirm: t('removeForGood'),
        keep: t('keep'),
        failed: t('removeFailed'),
      }}
      onConfirm={removeIt}
    />
  );
}
