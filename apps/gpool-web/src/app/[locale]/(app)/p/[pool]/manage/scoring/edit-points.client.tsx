'use client';

import {
  Alert,
  Button,
  Card,
  ChipGroup,
  DescriptionItem,
  DescriptionList,
  List,
  ListRow,
  NumberStepper,
  PageSection,
  ToggleChip,
} from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { type FormEvent, useEffect, useEffectEvent, useRef, useState } from 'react';
import { useRouter } from '../../../../../../../i18n/navigation.ts';
import { fieldCode } from '../../../../../../../lib/api-problems.ts';
import { browserApi } from '../../../../../../../lib/browser-api.ts';
import { type Pool, poolPath, type RuleSet, type Rules } from '../../../../../../../lib/pools.ts';
import forms from '../../../../../forms.module.css';
import {
  type MatchScoreLine,
  matchScoreLines,
  useLineTitles,
  useRuleSetName,
} from '../../../../rule-lines.ts';
import { RulesInShort } from '../../../../rules-in-short.tsx';

const mostPoints = 99;
const chosenSet = 'rule-set';

const endings: readonly { readonly score: string; readonly right: readonly MatchScoreLine[] }[] = [
  { score: '2–1', right: ['exactScore', 'goalDifference', 'outcome'] },
  { score: '1–0', right: ['goalDifference', 'outcome'] },
  { score: '3–0', right: ['outcome'] },
  { score: '1–1', right: [] },
];

export interface EditPointsProps {
  readonly pool: Pick<Pool, 'id' | 'shortId'>;
  readonly rules: Rules;
  readonly ruleSets: readonly RuleSet[];
}

export function EditPoints({ pool, rules, ruleSets }: EditPointsProps) {
  const t = useTranslations('scoring');
  const inRules = useTranslations('rules');
  const titles = useLineTitles();
  const nameOf = useRuleSetName();
  const router = useRouter();
  const put = browserApi.useMutation('put', '/api/v1/pools/{poolId}/rules');
  const form = useRef<HTMLFormElement>(null);
  const [draft, setDraft] = useState<Rules['matchScores'] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const points = draft ?? rules.matchScores;
  const givesPoints = matchScoreLines.some((line) => points[line] > 0);

  function isShown({ rules: { matchScores } }: RuleSet): boolean {
    return matchScoreLines.every((line) => matchScores[line] === points[line]);
  }

  const keepEarlyChoice = useEffectEvent(() => {
    const early = new FormData(form.current ?? undefined).get(chosenSet);
    const ruleSet = ruleSets.find(({ id }) => id === early);
    if (ruleSet !== undefined && !isShown(ruleSet)) {
      setDraft(ruleSet.rules.matchScores);
    }
  });

  useEffect(() => keepEarlyChoice(), []);

  function change(line: MatchScoreLine, given: number) {
    setDraft((before) => ({ ...(before ?? rules.matchScores), [line]: given }));
  }

  function wordsOf(error: unknown): string {
    switch (fieldCode(error)) {
      case 'nothing_given':
        return t('nothingGiven');
      case 'less_than_easier':
        return t('lessThanEasier');
      default:
        return t('failed');
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setProblem(null);
    setSaving(true);
    try {
      await put.mutateAsync({
        params: { path: { poolId: pool.id } },
        body: { matchScores: points },
      });
      router.push(poolPath(pool.shortId, '/rules'));
      router.refresh();
    } catch (error) {
      setProblem(wordsOf(error));
      setSaving(false);
    }
  }

  return (
    <form ref={form} className={forms.form} method="post" onSubmit={save} noValidate>
      <ChipGroup label={t('startFrom')}>
        {ruleSets.map((ruleSet) => (
          <ToggleChip
            key={ruleSet.id}
            type="radio"
            name={chosenSet}
            value={ruleSet.id}
            checked={isShown(ruleSet)}
            onChange={() => setDraft(ruleSet.rules.matchScores)}
          >
            {nameOf(ruleSet.id)}
          </ToggleChip>
        ))}
      </ChipGroup>
      <PageSection title={inRules('matchScores')}>
        <Card>
          <List>
            {matchScoreLines.map((line) => {
              const rule = titles[line];
              return (
                <ListRow
                  key={line}
                  title={rule}
                  end={
                    <NumberStepper
                      label={t('pointsFor', { rule })}
                      incrementLabel={t('more', { rule })}
                      decrementLabel={t('fewer', { rule })}
                      placeholder="0"
                      min={0}
                      max={mostPoints}
                      value={points[line]}
                      onValueChange={(given) => change(line, given ?? 0)}
                    />
                  }
                />
              );
            })}
          </List>
        </Card>
      </PageSection>
      <PageSection title={t('preview')}>
        <Card>
          <div className={forms.form}>
            <p>
              {givesPoints ? <RulesInShort rules={{ matchScores: points }} /> : t('nothingGiven')}
            </p>
            <p>{t('example')}</p>
            <DescriptionList>
              {endings.map(({ score, right }) => (
                <DescriptionItem
                  key={score}
                  label={t('ifItEnds', { score })}
                  value={inRules('points', {
                    points: Math.max(0, ...right.map((line) => points[line])),
                  })}
                />
              ))}
            </DescriptionList>
          </div>
        </Card>
      </PageSection>
      <Button type="submit" loading={saving}>
        {t('save')}
      </Button>
      {problem === null ? null : <Alert tone="danger">{problem}</Alert>}
    </form>
  );
}
