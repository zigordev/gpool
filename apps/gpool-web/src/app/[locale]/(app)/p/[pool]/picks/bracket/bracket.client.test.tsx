import '@zigordev/ui/ui.css';
import { act, type ComponentPropsWithRef, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type Locator, page, userEvent } from 'vitest/browser';
import {
  bracketWith,
  cupBracket,
  emptyBracket,
  type GroupName,
  groupId,
  halfBracket,
  locked,
  matchId,
  teamId,
  wholeBracket,
} from '../../../../../../../../test/brackets.ts';
import { office } from '../../../../../../../../test/pools.ts';
import { cleanup, render, renderAfter } from '../../../../../../../../test/render.tsx';
import { textsIn } from '../../../../../../../../test/texts.ts';
import type { Locale } from '../../../../../../../i18n/locales.ts';
import type { ReadyBracket, TreeMatch } from '../../../../../../../lib/brackets.ts';
import { BracketSaver } from '../../bracket-saver.client.tsx';
import { Bracket } from './bracket.client.tsx';

const api = vi.hoisted(() => ({ group: vi.fn(), winner: vi.fn() }));
const address = vi.hoisted(() => {
  const readers = new Set<() => void>();
  let search = '';
  return {
    read: () => search,
    subscribe(reader: () => void) {
      readers.add(reader);
      return () => readers.delete(reader);
    },
    goTo(next: string) {
      search = next;
      for (const reader of readers) {
        reader();
      }
    },
  };
});

vi.mock('../../../../../../../lib/browser-api.ts', () => ({
  browserApi: {
    useMutation: (_method: string, path: string) => ({
      mutateAsync: path.includes('group-picks') ? api.group : api.winner,
    }),
  },
}));
vi.mock('../../live-pool.client.tsx', () => ({ usePoolRefresh: () => vi.fn() }));
vi.mock('../../../../../../../i18n/navigation.ts', async () => {
  const { useSyncExternalStore } = await import('react');
  const { subscribe, read } = address;
  return {
    useSearchParams: () => new URLSearchParams(useSyncExternalStore(subscribe, read, read)),
  };
});
vi.mock('../../../../../../../lib/link.ts', () => ({
  Link: ({ prefetch, ...props }: ComponentPropsWithRef<'a'> & { readonly prefetch?: boolean }) => (
    <a {...props} data-asks-ahead={prefetch !== false} />
  ),
}));

const path = '/p/k7qp4dxm/picks/bracket';
const locks = 'It locks tomorrow.';
const kinds = {
  round_of_32: 'roundOf32',
  round_of_16: 'roundOf16',
  quarter_finals: 'quarterFinals',
  semi_finals: 'semiFinals',
  third_place: 'thirdPlace',
  final: 'final',
  matchday: 'matchday',
} as const;

let bring: (next: ReadyBracket) => Promise<void>;

interface StageProps {
  readonly first: ReadyBracket;
  readonly locale?: Locale;
}

function Stage({ first, locale = 'en' }: StageProps) {
  const [bracket, set] = useState(first);
  bring = async (next) => act(async () => set(next));
  const t = textsIn(locale);
  const names = bracket.tree.rounds.map(({ id, kind, position }) => [
    id,
    t(`rounds.${kinds[kind]}`, { number: position }),
  ]);
  return (
    <BracketSaver poolId={office.id}>
      <Bracket
        shortId={office.shortId}
        bracket={bracket}
        roundNames={Object.fromEntries(names)}
        locks={locks}
      />
    </BracketSaver>
  );
}

const t = textsIn('en');

async function show(bracket: ReadyBracket, step = 1, locale: Locale = 'en'): Promise<void> {
  address.goTo(step === 1 ? '' : `?round=${step}`);
  await render(<Stage first={bracket} locale={locale} />, locale);
}

const tabs = page.getByRole('navigation', { name: t('bracket.steps') });
const team = (name: string) => page.getByRole('button', { name: new RegExp(`^${name}`) });
const match = (name: string) => page.getByRole('group', { name, exact: true });
const best = match('Best thirds');
const state = page.getByRole('status').filter({ hasText: /^(Sav|Not|Lock|No)/ });

function cardOf(name: GroupName): Element | null {
  const title = page.getByRole('heading', { name: t('season.group', { name }) });
  return title.element().closest('.ds-card');
}

function rowsIn(name: GroupName): (string | null)[] {
  return [...(cardOf(name)?.querySelectorAll('li') ?? [])].map((row) => row.textContent);
}

function textsOf(locator: Locator): (string | null)[] {
  return locator.elements().map((element) => element.textContent);
}

function teamIds(...names: readonly (string | null)[]): (string | null)[] {
  return names.map((name) => name && teamId(name));
}

const orderSent = (name: GroupName, pick: unknown) =>
  expect(api.group).toHaveBeenLastCalledWith(
    expect.objectContaining({
      params: { path: { poolId: office.id, groupId: groupId(name) } },
      body: pick,
    })
  );
const winnerSent = (number: number, name: string) =>
  expect(api.winner).toHaveBeenLastCalledWith(
    expect.objectContaining({
      params: { path: { poolId: office.id, matchId: matchId(number) } },
      body: { teamId: teamId(name) },
    })
  );

let push: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  let saves = 0;
  const saved = async ({ params: { path: ids }, body }: Record<'params' | 'body', never>) => {
    saves += 1;
    const { poolId, ...own } = ids as Record<string, string>;
    expect(poolId).toBe(office.id);
    const updatedAt = new Date(Date.parse(emptyBracket.asOf) + saves).toISOString();
    return { ...own, ...(body as object), updatedAt };
  };
  api.group.mockImplementation(saved);
  api.winner.mockImplementation(saved);
  push = vi
    .spyOn(window.history, 'pushState')
    .mockImplementation((_state, _title, url) => address.goTo(new URL(String(url)).search));
});

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  api.group.mockReset();
  api.winner.mockReset();
  await page.viewport(414, 896);
});

describe('the groups of a bracket', () => {
  it('take the teams in the order in which they are tapped, and the last one by itself', async () => {
    await show(emptyBracket);
    expect(rowsIn('A')).toEqual(['Spain', 'Denmark', 'Scotland', 'Hungary']);
    await expect.element(page.getByText(t('bracket.placesMissing', { count: 18 }))).toBeVisible();

    await userEvent.click(team('Denmark'));
    expect(rowsIn('A')).toEqual(['Spain', 'Denmark1', 'Scotland', 'Hungary']);
    orderSent('A', { teamIds: teamIds('Denmark', null, null, null), wildCard: false });
    await expect.element(team('Denmark')).toHaveAttribute('aria-pressed', 'true');
    await expect.element(team('Spain')).toHaveAttribute('aria-pressed', 'false');

    await userEvent.click(team('Spain'));
    await userEvent.click(team('Hungary'));

    const out = t('bracket.out');
    expect(rowsIn('A')).toEqual(['Spain2', 'Denmark1', `Scotland${out}`, 'Hungary3']);
    const whole = teamIds('Denmark', 'Spain', 'Hungary', 'Scotland');
    await vi.waitFor(() => orderSent('A', { teamIds: whole, wildCard: false }));
    await expect.element(page.getByText(t('bracket.placesMissing', { count: 15 }))).toBeVisible();
    await expect.element(state).toHaveTextContent(t('picks.saved'));
  });

  it('give a place free when its team is tapped again, and fill the first free one next', async () => {
    await show(halfBracket);
    await expect.element(page.getByText(t('picks.complete')).first()).toBeVisible();

    await userEvent.click(team('Spain'));
    const out = t('bracket.out');
    expect(rowsIn('A')).toEqual(['Spain', 'Denmark2', 'Scotland3', `Hungary${out}`]);
    await userEvent.click(team('Scotland'));
    await userEvent.click(team('Scotland'));

    expect(rowsIn('A')).toEqual(['Spain3', 'Denmark2', 'Scotland1', `Hungary${out}`]);
    const swapped = teamIds('Scotland', 'Denmark', 'Spain', 'Hungary');
    await vi.waitFor(() => orderSent('A', { teamIds: swapped, wildCard: true }));
  });

  it('say so when one is not saved yet, on the page and at the group', async () => {
    api.group.mockRejectedValue(new TypeError('Failed to fetch'));
    await show(halfBracket);
    const isUnsaved = (name: GroupName) =>
      cardOf(name)?.textContent?.includes(t('picks.unsaved')) === true;

    await userEvent.click(team('Denmark'));

    await expect.element(state).toHaveTextContent(t('picks.unsaved'));
    expect((['A', 'B', 'C', 'D', 'E', 'F'] as const).filter(isUnsaved)).toEqual(['A']);
  });

  it('say how many go through, and let nobody choose more of the best thirds than that', async () => {
    await show(halfBracket);
    const hint = `${t('bracket.inOrder')} ${t('bracket.goThrough', { count: 2, thirds: 4 })}`;
    await expect.element(page.getByText(hint)).toBeVisible();
    await expect
      .element(page.getByText(t('bracket.chosen', { chosen: 4, count: 4 })))
      .toBeVisible();
    const chip = (name: string) => best.getByRole('checkbox', { name });
    await expect.element(chip('Poland')).toBeDisabled();
    await expect.element(chip('Scotland')).toBeChecked();

    await userEvent.click(best.getByText('Scotland'));
    orderSent('A', {
      teamIds: teamIds('Spain', 'Denmark', 'Scotland', 'Hungary'),
      wildCard: false,
    });
    await expect.element(chip('Poland')).toBeEnabled();
    await userEvent.click(best.getByText('Poland'));

    orderSent('B', { teamIds: teamIds('Germany', 'Croatia', 'Poland', 'Albania'), wildCard: true });
    await expect.element(chip('Poland')).toBeChecked();
    await expect.element(chip('Scotland')).toBeDisabled();
  });

  it('ask for no best thirds where only the first two go through', async () => {
    const { tree } = emptyBracket;
    const [firsts, ...others] = tree.rounds.slice(1);
    const signs = { 45: ['1A', '2B'], 46: ['1C', '2D'], 47: ['1B', '2A'], 48: ['1D', '2C'] };
    const signed = (match: TreeMatch): TreeMatch => {
      const [homeOrigin = null, awayOrigin = null] = signs[match.number as keyof typeof signs];
      return { ...match, homeOrigin, awayOrigin };
    };
    const rounds = firsts && [{ ...firsts, matches: firsts.matches.map(signed) }, ...others];
    await show({
      ...emptyBracket,
      tree: { groups: tree.groups.slice(0, 4), rounds: rounds ?? [] },
    });

    const hint = `${t('bracket.inOrder')} ${t('bracket.goThrough', { count: 2, thirds: 0 })}`;
    await expect.element(page.getByText(hint)).toBeVisible();
    await expect.element(best).not.toBeInTheDocument();
    for (const name of ['Scotland', 'Spain', 'Denmark']) {
      await userEvent.click(team(name));
    }

    const out = t('bracket.out');
    expect(rowsIn('A')).toEqual(['Spain2', 'Denmark3', 'Scotland1', `Hungary${out}`]);
    await vi.waitFor(() =>
      orderSent('A', {
        teamIds: teamIds('Scotland', 'Spain', 'Denmark', 'Hungary'),
        wildCard: false,
      })
    );
  });

  it('may be chosen among the best thirds before anybody knows the team', async () => {
    await show(emptyBracket);
    const third = t('bracket.from', { from: 'third', of: 'E', place: 3 });

    await userEvent.click(best.getByText(third));

    orderSent('E', { teamIds: [null, null, null, null], wildCard: true });
    await expect.element(best.getByRole('checkbox', { name: third })).toBeChecked();
    await expect
      .element(page.getByText(t('bracket.chosen', { chosen: 1, count: 4 })))
      .toBeVisible();
  });
});

describe('the winners of a bracket', () => {
  it('are chosen between the two teams of a match, and meet in the next round', async () => {
    await show(halfBracket, 2);
    const first = t('bracket.from', { from: 'first', of: 'C', place: 1 });
    const second = t('bracket.from', { from: 'second', of: 'A', place: 2 });
    await expect
      .element(match('Portugal – Wales').getByRole('radio', { name: `Portugal ${first}` }))
      .toBeChecked();
    const open = match('Denmark – Croatia');
    await expect.element(open.getByRole('radio', { checked: true })).not.toBeInTheDocument();
    await expect.element(page.getByText(t('picks.missing', { count: 1 }))).toBeVisible();

    await userEvent.click(open.getByRole('radio', { name: `Denmark ${second}` }));

    winnerSent(38, 'Denmark');
    await expect.element(page.getByText(t('picks.complete')).first()).toBeVisible();
    await userEvent.click(tabs.getByRole('link', { name: t('rounds.quarterFinals') }));
    await expect.element(match('Portugal – Denmark')).toBeVisible();
  });

  it('cannot be a team that is not known yet', async () => {
    await show(emptyBracket, 2);
    const first = t('bracket.from', { from: 'first', of: 'A', place: 1 });
    const second = t('bracket.from', { from: 'second', of: 'C', place: 2 });
    const third = t('bracket.from', { from: 'third', of: 'A/D/E/F', place: 3 });

    const sides = match(`${first} – ${second}`).getByRole('radio');
    expect(sides.elements()).toHaveLength(2);
    await expect.element(sides.first()).toBeDisabled();
    await expect.element(sides.last()).toBeDisabled();
    await expect.element(page.getByRole('radio', { name: third })).toBeDisabled();
    await expect
      .element(page.getByText(t('bracket.fills'), { exact: false }).first())
      .toBeVisible();

    await userEvent.click(tabs.getByRole('link', { name: t('rounds.semiFinals') }));
    await expect.element(match('Open – Open').first()).toBeVisible();
  });

  it('end with the champion, and with the third place', async () => {
    await show(wholeBracket, 5);
    const trophy = page.getByRole('paragraph').filter({ hasText: /^Spain$/ });
    await expect.element(trophy).toBeVisible();
    await expect.element(page.getByText(t('bracket.wins'))).toBeVisible();

    await userEvent.click(match('Spain – Portugal').getByRole('radio', { name: 'Portugal' }));
    winnerSent(52, 'Portugal');
    await expect.element(trophy).not.toBeInTheDocument();

    await userEvent.click(match('Netherlands – France').getByRole('radio', { name: 'France' }));
    expect(api.winner).toHaveBeenCalledOnce();
    await userEvent.click(
      match('Netherlands – France').getByRole('radio', { name: 'Netherlands' })
    );
    winnerSent(51, 'Netherlands');
  });

  it('say so when one is not saved yet, on the page and at the team', async () => {
    api.winner.mockRejectedValue(new TypeError('Failed to fetch'));
    await show(halfBracket, 2);
    await expect.element(state).toHaveTextContent(t('picks.saved'));
    const side = match('Denmark – Croatia').getByRole('radio', { name: /^Croatia/ });

    await userEvent.click(side);

    await expect.element(state).toHaveTextContent(t('picks.unsaved'));
    await expect.element(side).toHaveAccessibleName(expect.stringContaining(t('picks.unsaved')));
    await expect.element(side).toBeChecked();
  });
});

describe('the steps of a bracket', () => {
  const linkTo = (name: string) => tabs.getByRole('link', { name, exact: true });

  function pressHolding(link: Locator, held: MouseEventInit): boolean {
    let isOurs = true;
    const last = (event: MouseEvent) => {
      isOurs = event.defaultPrevented;
      event.preventDefault();
    };
    window.addEventListener('click', last, { once: true });
    const press = new MouseEvent('click', { bubbles: true, cancelable: true, ...held });
    link.element().dispatchEvent(press);
    return isOurs;
  }

  it('are tabs with an address each, and change without asking for a page', async () => {
    await show(halfBracket);
    const links = tabs.getByRole('link').elements();
    expect(links.map((link) => `${link.textContent} ${link.getAttribute('href')}`)).toEqual([
      `${t('bracket.groups')} ${path}`,
      `${t('rounds.roundOf16')} ${path}?round=2`,
      `${t('rounds.quarterFinals')} ${path}?round=3`,
      `${t('rounds.semiFinals')} ${path}?round=4`,
      `${t('rounds.final')} ${path}?round=5`,
    ]);
    const all = page.getByRole('link').elements();
    expect(all.map((link) => link.getAttribute('data-asks-ahead'))).toEqual(all.map(() => 'false'));

    await userEvent.click(linkTo(t('rounds.semiFinals')));

    expect(push).toHaveBeenCalledOnce();
    await expect.element(linkTo(t('rounds.semiFinals'))).toHaveAttribute('aria-current', 'page');
    await expect.element(match('Spain – Netherlands')).toBeVisible();
    await expect.element(team('Spain')).not.toBeInTheDocument();
    await expect.element(linkTo(t('rounds.semiFinals'))).toHaveFocus();
  });

  it.each([
    { metaKey: true },
    { ctrlKey: true },
    { shiftKey: true },
    { altKey: true },
    { button: 1 },
  ])('leave the press to the browser that asks for a new window: %o', async (held) => {
    await show(halfBracket);

    expect(pressHolding(linkTo(t('rounds.final')), held)).toBe(false);

    expect(push).not.toHaveBeenCalled();
    await expect.element(linkTo(t('bracket.groups'))).toHaveAttribute('aria-current', 'page');
  });

  it('go on at the foot of the page, and begin the next one at its top', async () => {
    await page.viewport(414, 500);
    await show(halfBracket);
    const next = page.getByRole('link', { name: t('rounds.roundOf16') }).last();

    await userEvent.click(next);

    await expect.element(linkTo(t('rounds.roundOf16'))).toHaveAttribute('aria-current', 'page');
    const title = page.getByRole('heading', { name: t('rounds.roundOf16') });
    await expect.element(tabs).toBeInViewport();
    await expect.element(title).toBeInViewport();
    expect(document.activeElement).toContainElement(title.element() as HTMLElement);
    await expect
      .element(page.getByRole('link', { name: t('rounds.quarterFinals') }).last())
      .toHaveAttribute('href', `${path}?round=3`);
  });

  it('end with the final, and begin with the first one for an address that is none', async () => {
    await show(halfBracket, 5);
    expect(page.getByRole('link').elements()).toHaveLength(5);

    await act(async () => address.goTo('?round=9'));

    await expect.element(linkTo(t('bracket.groups'))).toHaveAttribute('aria-current', 'page');
    await expect.element(team('Spain')).toBeVisible();
  });

  it('begin with the first round where a tournament has no groups', async () => {
    await show(cupBracket);

    expect(textsOf(tabs.getByRole('link'))).toEqual([
      t('rounds.quarterFinals'),
      t('rounds.semiFinals'),
      t('rounds.final'),
    ]);
    await expect
      .element(page.getByText(t('bracket.goesOn'), { exact: false }).first())
      .toBeVisible();
    await userEvent.click(match('Spain – Germany').getByRole('radio', { name: 'Germany' }));
    winnerSent(45, 'Germany');
  });
});

describe('a bracket that is locked', () => {
  it('shows the groups in the order of the person, and takes no taps any more', async () => {
    await show(emptyBracket);
    await userEvent.click(team('Spain'));
    await vi.waitFor(() => expect(api.group).toHaveBeenCalledOnce());

    const orders = {
      A: ['Denmark', 'Hungary', 'Spain', 'Scotland'],
      B: [null, 'Croatia', null, null],
    };
    await bring(locked(bracketWith({ orders, best: ['A', 'C'] })));

    await expect.element(state).toHaveTextContent(t('picks.locked'));
    expect(page.getByRole('button').elements()).toHaveLength(0);
    expect(page.getByRole('checkbox').elements()).toHaveLength(0);
    const out = t('bracket.out');
    expect(rowsIn('A')).toEqual(['Denmark1', 'Hungary2', 'Spain3', `Scotland${out}`]);
    expect(rowsIn('B')).toEqual(['Croatia2', 'Germany', 'Poland', 'Albania']);
    const third = t('bracket.from', { from: 'third', of: 'C', place: 3 });
    const chosen = t('bracket.bestChosen', { teams: `Spain and ${third}` });
    await expect.element(page.getByText(chosen)).toBeVisible();
  });

  it('shows the winners of the person', async () => {
    await show(locked(wholeBracket), 5);

    const final = page.getByRole('list', { name: 'Spain – Portugal' });
    expect(textsOf(final.getByRole('listitem'))).toEqual([
      `Spain${t('matches.yours')}`,
      'Portugal',
    ]);
    expect(page.getByRole('radio').elements()).toHaveLength(0);
    await expect.element(page.getByText(t('bracket.wins'))).not.toBeInTheDocument();
  });

  it('says so where nothing was chosen', async () => {
    await show(locked(emptyBracket));

    await expect.element(page.getByText(t('matches.noPick'))).toBeVisible();
    expect(rowsIn('A')).toEqual(['Spain', 'Denmark', 'Scotland', 'Hungary']);
  });
});

describe('a press before the scripts of the page arrive', () => {
  const first = <Stage first={halfBracket} />;

  it('is kept for a winner', async () => {
    address.goTo('?round=2');

    await renderAfter(() => {
      const radio = match('Denmark – Croatia').getByRole('radio', { name: /^Croatia/ });
      (radio.element() as HTMLInputElement).click();
    }, first);

    winnerSent(38, 'Croatia');
    expect(api.winner).toHaveBeenCalledOnce();
    await expect
      .element(match('Denmark – Croatia').getByRole('radio', { name: /^Croatia/ }))
      .toBeChecked();
  });

  it('is kept for one of the best thirds, and nothing is sent without one', async () => {
    address.goTo('');

    await renderAfter(() => {
      const chip = best.getByRole('checkbox', { name: 'Norway' });
      (chip.element() as HTMLInputElement).click();
    }, first);

    orderSent('C', {
      teamIds: teamIds('Portugal', 'Italy', 'Norway', 'Slovakia'),
      wildCard: false,
    });
    expect(api.group).toHaveBeenCalledOnce();
    expect(api.winner).not.toHaveBeenCalled();
    await expect.element(best.getByRole('checkbox', { name: 'Norway' })).not.toBeChecked();
  });
});

describe('a bracket on a computer', () => {
  beforeEach(async () => {
    await page.viewport(1280, 900);
  });

  it('is a page with everything at once, the groups and the whole tree', async () => {
    await show(halfBracket, 4);

    await expect.element(tabs).not.toBeInTheDocument();
    expect(textsOf(page.getByRole('heading', { level: 2 }))).toEqual([
      t('bracket.groups'),
      'Best thirds',
      t('bracket.yours'),
    ]);
    const tree = page.getByRole('heading', { level: 3 }).elements().slice(6);
    expect(tree.map((heading) => heading.textContent)).toEqual([
      t('rounds.roundOf16'),
      t('rounds.quarterFinals'),
      t('rounds.semiFinals'),
      t('rounds.final'),
      t('rounds.thirdPlace'),
      t('bracket.champion'),
    ]);
    await expect.element(page.getByText(t('picks.missing', { count: 5 }))).toBeVisible();

    await userEvent.click(match('Denmark – Croatia').getByText('Denmark'));
    winnerSent(38, 'Denmark');
    await userEvent.click(match('Portugal – Denmark').getByText('Portugal'));
    winnerSent(48, 'Portugal');

    await expect.element(match('France – Portugal')).toBeVisible();
    await expect.element(page.getByText(t('picks.missing', { count: 3 }))).toBeVisible();
  });

  it('changes its first matches with the groups, and keeps the winners that still play there', async () => {
    await show(wholeBracket);
    await expect.element(match('Germany – Türkiye')).toBeVisible();

    await userEvent.click(team('Germany'));

    const open = t('bracket.from', { from: 'first', of: 'B', place: 1 });
    await expect.element(match(`${open} – Türkiye`)).toBeVisible();
    await expect
      .element(match('Spain – Italy').getByRole('radio', { name: 'Spain' }))
      .toBeChecked();
    await expect.element(page.getByText(t('picks.missing', { count: 1 }))).toBeVisible();
  });

  it('shows the tree first once it is locked, and what is not saved at its team', async () => {
    api.winner.mockRejectedValue(new TypeError('Failed to fetch'));
    await show(halfBracket);
    await userEvent.click(match('Denmark – Croatia').getByText('Croatia'));
    await expect
      .element(match('Denmark – Croatia').getByText(t('picks.unsaved')))
      .toBeInTheDocument();

    await bring(locked(wholeBracket));

    expect(textsOf(page.getByRole('heading', { level: 2 }))).toEqual([
      t('bracket.yours'),
      t('bracket.groups'),
      'Best thirds',
    ]);
    await expect.element(page.getByRole('list', { name: 'Spain – Portugal' })).toBeVisible();
  });

  it('speaks Spanish', async () => {
    await show(halfBracket, 1, 'es');
    const es = textsIn('es');

    const third = es('bracket.from', { from: 'third', of: 'C', place: 3 });
    expect(third).not.toBe(t('bracket.from', { from: 'third', of: 'C', place: 3 }));
    await expect.element(match('Dinamarca – Croacia')).toBeVisible();
    await expect.element(page.getByRole('heading', { name: es('bracket.yours') })).toBeVisible();
  });
});
