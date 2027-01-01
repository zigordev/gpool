import { act, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import {
  bracketPoints,
  classic,
  fourThreeTwo,
  office,
  ruleSets,
  simple,
} from '../../../../../../../../test/pools.ts';
import { cleanup, render } from '../../../../../../../../test/render.tsx';
import { rulesInShort, textsIn } from '../../../../../../../../test/texts.ts';
import { poolPath, type Rules, rulesFor } from '../../../../../../../lib/pools.ts';
import type { MatchScoreLine } from '../../../../rule-lines.ts';
import { EditPoints, type EditPointsProps } from './edit-points.client.tsx';

const api = vi.hoisted(() => ({ put: vi.fn() }));
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));

vi.mock('../../../../../../../lib/browser-api.ts', () => ({
  browserApi: { useMutation: () => ({ mutateAsync: api.put }) },
}));
vi.mock('../../../../../../../i18n/navigation.ts', () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const t = textsIn('en');
const save = page.getByRole('button', { name: t('scoring.save') });
const alert = page.getByRole('alert');
const bracket = page.getByRole('checkbox', { name: t('bracket.title') });

const inLeague = ruleSets.map((set) => ({
  ...set,
  rules: rulesFor(set.rules, { games: ['match_scores'] }),
}));

let bring: (rules: Rules) => Promise<void>;

interface ScoringProps extends Partial<Pick<EditPointsProps, 'ruleSets' | 'knockout'>> {
  readonly first: Rules;
}

function Scoring(props: ScoringProps) {
  const { first, ruleSets: sets = ruleSets } = props;
  const { knockout = ['quarter_finals', 'semi_finals', 'third_place', 'final'] } = props;
  const [rules, set] = useState(first);
  bring = async (next) => act(async () => set(next));
  return <EditPoints pool={office} rules={rules} ruleSets={sets} knockout={knockout} />;
}

function ruleOf(line: MatchScoreLine) {
  return { rule: t(`rules.${line}`) };
}

function field(line: MatchScoreLine) {
  return page.getByRole('textbox', { name: t('scoring.pointsFor', ruleOf(line)) });
}

function numberOf(rule: string) {
  return page.getByRole('textbox', { name: t('scoring.pointsFor', { rule }) });
}

function namesOfNumbers(): (string | null)[] {
  return page
    .getByRole('textbox')
    .elements()
    .map((field) => field.getAttribute('aria-label'));
}

function set(name: string) {
  return page.getByRole('radio', { name });
}

async function expectPoints(exactScore: string, goalDifference: string, outcome: string) {
  await expect.element(field('exactScore')).toHaveValue(exactScore);
  await expect.element(field('goalDifference')).toHaveValue(goalDifference);
  await expect.element(field('outcome')).toHaveValue(outcome);
}

function earned(): string[] {
  return page
    .getByRole('definition')
    .elements()
    .map((definition) => definition.textContent);
}

const points = (...given: number[]) => given.map((points) => t('rules.points', { points }));

describe('changing what a pick earns', () => {
  it('starts from the points of the pool, and marks the ready-made set they are', async () => {
    await render(<Scoring first={classic} />);

    await expectPoints('10', '0', '5');
    await expect.element(set(t('rules.classic'))).toBeChecked();
    await expect.element(set(t('rules.simple'))).not.toBeChecked();
    const read = rulesInShort('en', { exactScoreInShort: 10, outcomeInShort: 5 });
    await expect.element(page.getByText(`${read} ${t('rules.bracketToo')}`)).toBeVisible();
    expect(earned()).toEqual(points(10, 5, 5, 0));
  });

  it('fills in a ready-made set, and shows what a pick would earn with it', async () => {
    await render(<Scoring first={classic} />);

    await userEvent.click(set(t('rules.fourThreeTwo')));

    await expectPoints('4', '3', '2');
    await expect.element(set(t('rules.fourThreeTwo'))).toBeChecked();
    await expect.element(set(t('rules.classic'))).not.toBeChecked();
    const read = { exactScoreInShort: 4, goalDifferenceInShort: 3, outcomeInShort: 2 };
    await expect.element(page.getByText(rulesInShort('en', read))).toBeVisible();
    expect(earned()).toEqual(points(4, 3, 2, 0));
    expect(api.put).not.toHaveBeenCalled();
  });

  it('saves the numbers as one document, and shows the rules as everyone reads them', async () => {
    api.put.mockResolvedValue(fourThreeTwo);
    await render(<Scoring first={classic} />);

    await userEvent.fill(field('exactScore'), '12');
    await userEvent.click(
      page.getByRole('button', { name: t('scoring.more', ruleOf('goalDifference')) })
    );
    await userEvent.click(
      page.getByRole('button', { name: t('scoring.fewer', ruleOf('outcome')) })
    );
    await expectPoints('12', '1', '4');
    expect(earned()).toEqual(points(12, 4, 4, 0));
    for (const name of ['classic', 'simple', 'fourThreeTwo'] as const) {
      await expect.element(set(t(`rules.${name}`))).not.toBeChecked();
    }
    await userEvent.click(save);

    await vi.waitFor(() =>
      expect(router.push).toHaveBeenCalledExactlyOnceWith(poolPath(office.shortId, '/rules'))
    );
    expect(api.put).toHaveBeenCalledExactlyOnceWith({
      params: { path: { poolId: office.id } },
      body: {
        matchScores: { exactScore: 12, goalDifference: 1, outcome: 4 },
        bracket: bracketPoints,
      },
    });
    expect(router.refresh).toHaveBeenCalled();
    await expect.element(alert).not.toBeInTheDocument();
  });

  it('goes down to 0, and counts an emptied number as 0', async () => {
    await render(<Scoring first={simple} />);

    const fewer = page.getByRole('button', { name: t('scoring.fewer', ruleOf('outcome')) });
    await userEvent.click(fewer);
    await expectPoints('3', '0', '0');
    await expect.element(fewer).toBeDisabled();

    await userEvent.click(set(t('rules.classic')));
    await userEvent.clear(field('outcome'));

    expect(earned()).toEqual(points(10, 0, 0, 0));
    await userEvent.tab();
    await expect.element(field('outcome')).toHaveValue('0');
    await userEvent.clear(field('exactScore'));
    await expect.element(page.getByText(t('scoring.nothingGiven'))).toBeVisible();
    await userEvent.type(field('exactScore'), '7');
    await expectPoints('7', '0', '0');
    expect(earned()).toEqual(points(7, 0, 0, 0));
  });

  it.each([
    ['nothing_given', 'nothingGiven'],
    ['less_than_easier', 'lessThanEasier'],
    ['too_big', 'failed'],
  ] as const)('says in words why nothing was saved: %s', async (code, words) => {
    const errors = [{ in: 'body', pointer: '/matchScores', code, detail: 'is refused' }];
    api.put
      .mockRejectedValueOnce({ status: 400, code: 'request.invalid', params: { errors } })
      .mockResolvedValueOnce(simple);
    await render(<Scoring first={fourThreeTwo} />);

    await userEvent.click(page.getByRole('button', { name: t('scoring.more', ruleOf('outcome')) }));
    await userEvent.click(save);

    await expect.element(alert).toHaveTextContent(t(`scoring.${words}`));
    await expectPoints('4', '3', '3');
    expect(router.push).not.toHaveBeenCalled();

    await userEvent.click(save);
    await vi.waitFor(() => expect(router.push).toHaveBeenCalled());
    await expect.element(alert).not.toBeInTheDocument();
  });

  it.each([
    ['/bracket', 'nothing_given', 'nothingInBracket'],
    ['/bracket/semiFinals/exactMatch', 'less_than_easier', 'lessInBracket'],
    ['/bracket', 'not_in_season', 'failed'],
  ] as const)('says in words what is wrong in the bracket: %s %s', async (pointer, code, words) => {
    const errors = [{ in: 'body', pointer, code, detail: 'is refused' }];
    api.put.mockRejectedValue({ status: 400, code: 'request.invalid', params: { errors } });
    await render(<Scoring first={classic} />);

    await userEvent.click(save);

    await expect.element(alert).toHaveTextContent(t(`scoring.${words}`));
    expect(router.push).not.toHaveBeenCalled();
  });

  it('takes the points another admin saves, unless a number was changed here', async () => {
    await render(<Scoring first={classic} />);

    await bring(simple);
    await expectPoints('3', '0', '1');

    await userEvent.fill(field('exactScore'), '9');
    await bring(fourThreeTwo);
    await expectPoints('9', '0', '1');
  });
});

describe('the bracket among the games of a pool', () => {
  const semiFinals = t('rounds.semiFinals');
  const exactly = t('rules.rightMatch', { round: semiFinals });
  const onlyScores: Rules = { matchScores: classic.matchScores };

  it('has a number for each line of the rounds that the season plays', async () => {
    await render(<Scoring first={classic} knockout={['semi_finals', 'final']} />);

    const inBracket = [
      exactly,
      t('rules.rightRound', { round: semiFinals }),
      t('rounds.final'),
      t('bracket.champion'),
    ];
    expect(namesOfNumbers().slice(3)).toEqual(
      inBracket.map((rule) => t('scoring.pointsFor', { rule }))
    );
    await expect.element(numberOf(exactly)).toHaveValue('8');
    await expect.element(numberOf(t('bracket.champion'))).toHaveValue('15');
    await expect.element(page.getByText(t('rules.eachFinalist'))).toBeVisible();
    await expect.element(page.getByText(t('rules.matchOrRound'))).toBeVisible();
    await expect
      .element(page.getByRole('checkbox', { name: t('rules.matchScores') }))
      .toBeDisabled();
  });

  it('saves each number of it where it belongs, also those of a round that is not shown', async () => {
    api.put.mockResolvedValue(classic);
    await render(<Scoring first={classic} />);

    const changes = [
      [exactly, '9'],
      [t('rules.rightRound', { round: semiFinals }), '5'],
      [t('rounds.final'), '11'],
      [t('bracket.champion'), '16'],
      [t('rounds.thirdPlace'), '6'],
    ] as const;
    for (const [rule, given] of changes) {
      await userEvent.fill(numberOf(rule), given);
    }
    await expect.element(set(t('rules.classic'))).not.toBeChecked();
    await userEvent.click(save);

    await vi.waitFor(() => expect(router.push).toHaveBeenCalled());
    const changed = {
      semiFinals: { exactMatch: 9, rightRound: 5 },
      final: 11,
      champion: 16,
      thirdPlace: 6,
    };
    expect(api.put).toHaveBeenCalledExactlyOnceWith({
      params: { path: { poolId: office.id } },
      body: { matchScores: classic.matchScores, bracket: { ...bracketPoints, ...changed } },
    });
  });

  it('goes when it is switched off, and comes back with its numbers', async () => {
    api.put.mockResolvedValue(classic);
    await render(<Scoring first={classic} />);
    await userEvent.fill(numberOf(exactly), '9');

    await userEvent.click(bracket);

    await expect.element(bracket).not.toBeChecked();
    expect(namesOfNumbers()).toHaveLength(3);
    await expect.element(page.getByText(t('rules.bracketToo'))).not.toBeInTheDocument();
    await userEvent.click(save);
    await vi.waitFor(() =>
      expect(api.put).toHaveBeenCalledExactlyOnceWith({
        params: { path: { poolId: office.id } },
        body: onlyScores,
      })
    );

    await userEvent.click(bracket);
    await expect.element(numberOf(exactly)).toHaveValue('9');
  });

  it('starts from the ready-made points in a pool that has not played it', async () => {
    api.put.mockResolvedValue(classic);
    await render(<Scoring first={onlyScores} />);
    await expect.element(bracket).not.toBeChecked();
    await expect.element(set(t('rules.classic'))).not.toBeChecked();

    await userEvent.click(bracket);

    await expect.element(numberOf(exactly)).toHaveValue('8');
    await expect.element(set(t('rules.classic'))).toBeChecked();
    await userEvent.click(save);
    await vi.waitFor(() =>
      expect(api.put).toHaveBeenCalledExactlyOnceWith({
        params: { path: { poolId: office.id } },
        body: classic,
      })
    );
  });

  it('comes and goes with the ready-made set', async () => {
    await render(<Scoring first={classic} />);

    await userEvent.click(set(t('rules.simple')));
    await expect.element(bracket).not.toBeChecked();
    await expect.element(set(t('rules.simple'))).toBeChecked();

    await userEvent.click(set(t('rules.classic')));
    await expect.element(bracket).toBeChecked();
    await expect.element(numberOf(exactly)).toHaveValue('8');
  });

  it('is not offered where the season has no knockout', async () => {
    await render(<Scoring first={onlyScores} ruleSets={inLeague} knockout={[]} />);

    await expect.element(set(t('rules.classic'))).toBeChecked();
    await expect.element(page.getByText(t('scoring.games'))).not.toBeInTheDocument();
    expect(page.getByRole('checkbox').elements()).toEqual([]);
    expect(namesOfNumbers()).toHaveLength(3);
  });
});
