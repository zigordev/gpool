'use client';

import {
  Alert,
  Button,
  Card,
  Checkbox,
  CheckboxGroup,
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
import { fieldCode, isAbout } from '../../../../../../../lib/api-problems.ts';
import { browserApi } from '../../../../../../../lib/browser-api.ts';
import {
  type BracketPoints,
  type Pool,
  type PoolRound,
  poolPath,
  type RuleSet,
  type Rules,
} from '../../../../../../../lib/pools.ts';
import forms from '../../../../../forms.module.css';
import page from '../../../../layout.module.css';
import {
  type MatchScoreLine,
  matchScoreLines,
  useBracketRules,
  useLineTitles,
  useRuleSetName,
} from '../../../../rule-lines.ts';
import { RulesInShort } from '../../../../rules-in-short.tsx';

const mostPoints = 99;
const chosenSet = 'rule-set';
const chosenGame = 'bracket';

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
  readonly knockout: readonly PoolRound['kind'][];
}

interface Draft {
  readonly matchScores: Rules['matchScores'];
  readonly bracket: BracketPoints | undefined;
  readonly playsBracket: boolean;
}

interface PointsRowProps {
  readonly rule: string;
  readonly detail?: string | undefined;
  readonly points: number;
  readonly onChange: (points: number) => void;
}

function PointsRow({ rule, detail, points, onChange }: PointsRowProps) {
  const t = useTranslations('scoring');
  return (
    <ListRow
      title={rule}
      detail={detail}
      end={
        <NumberStepper
          label={t('pointsFor', { rule })}
          incrementLabel={t('more', { rule })}
          decrementLabel={t('fewer', { rule })}
          placeholder="0"
          min={0}
          max={mostPoints}
          value={points}
          onValueChange={(given) => onChange(given ?? 0)}
        />
      }
    />
  );
}

export function EditPoints({ pool, rules, ruleSets, knockout }: EditPointsProps) {
  const t = useTranslations('scoring');
  const inRules = useTranslations('rules');
  const tree = useTranslations('bracket');
  const titles = useLineTitles();
  const bracketRules = useBracketRules();
  const nameOf = useRuleSetName();
  const router = useRouter();
  const put = browserApi.useMutation('put', '/api/v1/pools/{poolId}/rules');
  const form = useRef<HTMLFormElement>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const shown = draft ?? draftOf(rules);
  const { matchScores, bracket, playsBracket } = shown;
  const written: Rules =
    bracket !== undefined && playsBracket ? { matchScores, bracket } : { matchScores };
  const givesPoints = matchScoreLines.some((line) => matchScores[line] > 0);

  function draftOf({ matchScores: scores, bracket: own }: Rules): Draft {
    const offered = ruleSets.find((set) => set.rules.bracket !== undefined)?.rules.bracket;
    return { matchScores: scores, bracket: own ?? offered, playsBracket: own !== undefined };
  }

  function numbersIn({ matchScores: scores, bracket: own }: Rules): (number | undefined)[] {
    return [
      ...matchScoreLines.map((line) => scores[line]),
      ...bracketRules.map(({ of }) => own && of(own)),
    ];
  }

  function isShown(ruleSet: RuleSet): boolean {
    const numbers = numbersIn(written);
    return numbersIn(ruleSet.rules).every((number, at) => number === numbers[at]);
  }

  function change(part: Partial<Draft>) {
    setDraft((before) => ({ ...(before ?? draftOf(rules)), ...part }));
  }

  const keepEarlyChoice = useEffectEvent(() => {
    const early = new FormData(form.current ?? undefined);
    const ruleSet = ruleSets.find(({ id }) => id === early.get(chosenSet));
    if (ruleSet !== undefined && !isShown(ruleSet)) {
      setDraft(draftOf(ruleSet.rules));
    } else if (bracket !== undefined && early.has(chosenGame) !== playsBracket) {
      change({ playsBracket: !playsBracket });
    }
  });

  useEffect(() => keepEarlyChoice(), []);

  function wordsOf(error: unknown): string {
    const inBracket = isAbout(error, 'bracket');
    switch (fieldCode(error)) {
      case 'nothing_given':
        return inBracket ? t('nothingInBracket') : t('nothingGiven');
      case 'less_than_easier':
        return inBracket ? t('lessInBracket') : t('lessThanEasier');
      default:
        return t('failed');
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setProblem(null);
    setSaving(true);
    try {
      await put.mutateAsync({ params: { path: { poolId: pool.id } }, body: written });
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
            onChange={() => setDraft(draftOf(ruleSet.rules))}
          >
            {nameOf(ruleSet.id)}
          </ToggleChip>
        ))}
      </ChipGroup>
      {bracket === undefined ? null : (
        <CheckboxGroup label={t('games')}>
          <Checkbox
            label={inRules('matchScores')}
            description={t('matchScoresText')}
            checked
            disabled
          />
          <Checkbox
            label={tree('title')}
            description={t('bracketText')}
            name={chosenGame}
            checked={playsBracket}
            onChange={(event) => change({ playsBracket: event.target.checked })}
          />
        </CheckboxGroup>
      )}
      <PageSection title={inRules('matchScores')}>
        <Card>
          <List>
            {matchScoreLines.map((line) => (
              <PointsRow
                key={line}
                rule={titles[line]}
                points={matchScores[line]}
                onChange={(points) => change({ matchScores: { ...matchScores, [line]: points } })}
              />
            ))}
          </List>
        </Card>
      </PageSection>
      {bracket === undefined || !playsBracket ? null : (
        <PageSection title={tree('title')}>
          <Card>
            <List>
              {bracketRules
                .filter(({ kind }) => knockout.includes(kind))
                .map((rule) => (
                  <PointsRow
                    key={rule.title}
                    rule={rule.title}
                    detail={rule.detail}
                    points={rule.of(bracket)}
                    onChange={(points) => change({ bracket: rule.change(bracket, points) })}
                  />
                ))}
            </List>
          </Card>
          <p className={page.hint}>{inRules('matchOrRound')}</p>
        </PageSection>
      )}
      <PageSection title={t('preview')}>
        <Card>
          <div className={forms.form}>
            <p>{givesPoints ? <RulesInShort rules={written} /> : t('nothingGiven')}</p>
            <p>{t('example')}</p>
            <DescriptionList>
              {endings.map(({ score, right }) => (
                <DescriptionItem
                  key={score}
                  label={t('ifItEnds', { score })}
                  value={inRules('points', {
                    points: Math.max(0, ...right.map((line) => matchScores[line])),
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
