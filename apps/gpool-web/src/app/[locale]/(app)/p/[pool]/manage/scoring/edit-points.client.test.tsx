import { act, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import {
  classic,
  fourThreeTwo,
  office,
  ruleSets,
  simple,
} from '../../../../../../../../test/pools.ts';
import { cleanup, render } from '../../../../../../../../test/render.tsx';
import { rulesInShort, textsIn } from '../../../../../../../../test/texts.ts';
import { poolPath, type Rules } from '../../../../../../../lib/pools.ts';
import type { MatchScoreLine } from '../../../../rule-lines.ts';
import { EditPoints } from './edit-points.client.tsx';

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

let bring: (rules: Rules) => Promise<void>;

function Scoring({ first }: { readonly first: Rules }) {
  const [rules, set] = useState(first);
  bring = async (next) => act(async () => set(next));
  return <EditPoints pool={office} rules={rules} ruleSets={ruleSets} />;
}

function ruleOf(line: MatchScoreLine) {
  return { rule: t(`rules.${line}`) };
}

function field(line: MatchScoreLine) {
  return page.getByRole('textbox', { name: t('scoring.pointsFor', ruleOf(line)) });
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
    await expect
      .element(page.getByText(rulesInShort('en', { exactScoreInShort: 10, outcomeInShort: 5 })))
      .toBeVisible();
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
      body: { matchScores: { exactScore: 12, goalDifference: 1, outcome: 4 } },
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

  it('takes the points another admin saves, unless a number was changed here', async () => {
    await render(<Scoring first={classic} />);

    await bring(simple);
    await expectPoints('3', '0', '1');

    await userEvent.fill(field('exactScore'), '9');
    await bring(fourThreeTwo);
    await expectPoints('9', '0', '1');
  });
});
