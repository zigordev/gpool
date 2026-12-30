import { act, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { alsoTonight, officeRound, tonight } from '../../../../../../test/picks.ts';
import { office } from '../../../../../../test/pools.ts';
import { cleanup, render } from '../../../../../../test/render.tsx';
import { textsIn } from '../../../../../../test/texts.ts';
import type { Locale } from '../../../../../i18n/locales.ts';
import type { PickedMatch } from '../../../../../lib/pools.ts';
import { PickSaver } from '../pick-saver.client.tsx';
import type { MatchToPick } from './pick-card.client.tsx';
import { type DayOfPicks, PickList, type PickListProps } from './pick-list.client.tsx';

const api = vi.hoisted(() => ({ put: vi.fn() }));
const refresh = vi.hoisted(() => vi.fn());

vi.mock('../../../../../lib/browser-api.ts', () => ({
  browserApi: { useMutation: () => ({ mutateAsync: api.put }) },
}));
vi.mock('../live-pool.client.tsx', () => ({ usePoolRefresh: () => refresh }));

const { asOf } = officeRound;
const t = textsIn('en');

function secondsLater(seconds: number): string {
  return new Date(Date.parse(asOf) + seconds * 1000).toISOString();
}

function toPick(
  { homeTeam, awayTeam, ...match }: PickedMatch,
  changes: Partial<MatchToPick> = {}
): MatchToPick {
  return {
    ...match,
    time: '21:00',
    home: { id: homeTeam?.id ?? '', name: homeTeam?.names.en ?? '' },
    away: { id: awayTeam?.id ?? '', name: awayTeam?.names.en ?? '' },
    ...changes,
  };
}

const picked = toPick(tonight);
const missing = toPick(alsoTonight);

function daysWith(...matches: MatchToPick[]): DayOfPicks[] {
  return [{ name: 'Today', matches }];
}

let bring: (next: Partial<PickListProps>) => Promise<void>;

function Stage({ first }: { readonly first: PickListProps }) {
  const [props, set] = useState(first);
  bring = async (next) => act(async () => set({ ...props, ...next }));
  return (
    <PickSaver poolId={office.id}>
      <PickList {...props} />
    </PickSaver>
  );
}

async function show(days: readonly DayOfPicks[], locale?: Locale): Promise<void> {
  await render(<Stage first={{ title: 'Matchday 2', asOf, days }} />, locale);
}

const teams = {
  picked: page.getByRole('group', { name: 'Spain – Portugal' }),
  missing: page.getByRole('group', { name: 'Croatia – Hungary' }),
};
const goalsOf = (team: string) =>
  page.getByRole('textbox', { name: t('result.goals', { team }), exact: true });
const said = (words: string) => page.getByRole('status').filter({ hasText: words });

function states(): (string | null)[] {
  const all = page.getByRole('status').elements();
  return all.map((state) => state.textContent).filter(Boolean);
}

async function press(name: string): Promise<void> {
  await userEvent.click(page.getByRole('button', { name, exact: true }));
}

async function pressWithoutTime(name: string): Promise<void> {
  const button = page.getByRole('button', { name, exact: true }).element();
  await act(async () => button.dispatchEvent(new MouseEvent('click', { bubbles: true })));
}

function bodies(): string[] {
  return api.put.mock.calls.map(([{ body }]) => `${body.home}-${body.away}`);
}

let saves: number;

beforeEach(() => {
  saves = 0;
  api.put.mockImplementation(async ({ params, body: { home, away } }) => {
    saves += 1;
    return {
      matchId: params.path.matchId,
      home,
      away,
      updatedAt: new Date(Date.parse(asOf) + saves).toISOString(),
    };
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  api.put.mockReset();
  refresh.mockClear();
});

describe('the picks of a round', () => {
  it('shows its matches day by day, each with its time, its pick and what is missing', async () => {
    await show([
      { name: 'Today', matches: [picked, missing] },
      { name: 'Saturday, June 17', matches: [toPick(alsoTonight, { id: 'other', time: '18:00' })] },
    ]);

    const headings = page.getByRole('heading').elements();
    expect(headings.map((heading) => heading.textContent)).toEqual([
      'Matchday 2',
      'Today',
      'Saturday, June 17',
    ]);
    await expect.element(page.getByText(t('picks.missing', { count: 2 }))).toBeVisible();
    await expect.element(page.getByText(t('picks.how'))).toBeVisible();
    await expect.element(goalsOf('Spain')).toHaveValue('2');
    await expect.element(goalsOf('Portugal')).toHaveValue('1');
    await expect.element(goalsOf('Croatia').first()).toHaveValue('');
    expect(states()).toEqual([t('picks.saved'), t('picks.none'), t('picks.none')]);
    await expect.element(page.getByText('18:00')).toBeVisible();
  });

  it('says when every pick is made, in Spanish too', async () => {
    await show(daysWith(picked), 'es');

    await expect.element(page.getByText(textsIn('es')('picks.complete'))).toBeVisible();
    await expect.element(said(textsIn('es')('picks.saved'))).toBeVisible();
  });

  it('says so when no match takes a pick, and leaves out the ones that were locked before', async () => {
    await show(daysWith({ ...picked, open: false }, { ...missing, open: false }));

    await expect.element(page.getByText(t('picks.emptyTitle'))).toBeVisible();
    await expect.element(page.getByText(t('picks.how'))).not.toBeInTheDocument();
    await expect.element(page.getByText(t('picks.complete'))).not.toBeInTheDocument();
    await expect.element(teams.picked).not.toBeInTheDocument();
  });
});

describe('making a pick', () => {
  it('takes the first number of one team, gives the other none, and is saved and counted at once', async () => {
    await show(daysWith(picked, missing));

    await press(t('result.moreGoals', { team: 'Hungary' }));

    await expect.element(goalsOf('Croatia')).toHaveValue('0');
    await expect.element(goalsOf('Hungary')).toHaveValue('0');
    await expect.element(page.getByText(t('picks.complete'))).toBeVisible();
    expect(said(t('picks.saved')).elements()).toHaveLength(2);
    expect(api.put).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        params: { path: { poolId: office.id, matchId: missing.id } },
        body: { homeTeamId: missing.home.id, awayTeamId: missing.away.id, home: 0, away: 0 },
      })
    );
  });

  it('sends every change, one after the other, and the newest last', async () => {
    const { promise, resolve } = Promise.withResolvers<unknown>();
    api.put.mockReturnValueOnce(promise);
    await show(daysWith(picked));

    await press(t('result.moreGoals', { team: 'Spain' }));
    await press(t('result.moreGoals', { team: 'Spain' }));
    await press(t('result.fewerGoals', { team: 'Portugal' }));
    expect(bodies()).toEqual(['3-1']);
    await act(async () => resolve({ home: 3, away: 1, updatedAt: secondsLater(1) }));

    await vi.waitFor(() => expect(bodies()).toEqual(['3-1', '4-0']));
    await expect.element(goalsOf('Spain')).toHaveValue('4');
    await expect.element(goalsOf('Portugal')).toHaveValue('0');
  });

  it('takes a typed number, saves nothing while the field is empty, and then shows the number again', async () => {
    await show(daysWith(picked));

    await userEvent.clear(goalsOf('Spain'));
    await expect.element(goalsOf('Spain')).toHaveValue('');
    expect(api.put).not.toHaveBeenCalled();
    await userEvent.tab();
    await expect.element(goalsOf('Spain')).toHaveValue('2');

    await userEvent.clear(goalsOf('Spain'));
    await userEvent.type(goalsOf('Spain'), '4');
    await vi.waitFor(() => expect(bodies()).toEqual(['4-1']));
    await expect.element(teams.picked).toBeVisible();
  });

  it('says that it is saving only when that takes a moment', async () => {
    const { promise, resolve } = Promise.withResolvers<unknown>();
    api.put.mockReturnValueOnce(promise);
    await show(daysWith(missing));
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

    await pressWithoutTime(t('result.moreGoals', { team: 'Croatia' }));
    await act(async () => vi.advanceTimersByTimeAsync(399));
    expect(states()).toEqual([t('picks.none')]);
    await act(async () => vi.advanceTimersByTimeAsync(1));
    expect(states()).toEqual([t('picks.saving')]);

    await act(async () => resolve({ home: 0, away: 0, updatedAt: secondsLater(1) }));
    expect(states()).toEqual([t('picks.saved')]);
    await pressWithoutTime(t('result.moreGoals', { team: 'Croatia' }));
    await act(async () => vi.advanceTimersByTimeAsync(60_000));
    expect(states()).toEqual([t('picks.saved')]);
    expect(bodies()).toEqual(['0-0', '1-0']);
  });

  it('does not count as made until it is saved, and says that it is tried again', async () => {
    api.put.mockRejectedValue(new TypeError('Failed to fetch'));
    await show(daysWith(missing));

    await press(t('result.moreGoals', { team: 'Croatia' }));

    await expect.element(said(t('picks.unsaved'))).toBeVisible();
    await expect.element(goalsOf('Croatia')).toHaveValue('0');
    await expect.element(page.getByText(t('picks.missing', { count: 1 }))).toBeVisible();
  });

  it('goes back to the saved one when the API refuses the new one', async () => {
    api.put.mockRejectedValue({ status: 409, code: 'pick.locked' });
    await show(daysWith(picked));

    await press(t('result.moreGoals', { team: 'Spain' }));

    const locked = t('picks.isLocked', { match: 'Spain – Portugal' });
    await expect.element(page.getByText(locked)).toBeVisible();
    await expect.element(goalsOf('Spain')).toHaveValue('2');
    expect(refresh).toHaveBeenCalledOnce();
  });
});

describe('the picks while the page stays open', () => {
  it('follow a newer pick from another window, and keep one that the page does not know yet', async () => {
    await show(daysWith(picked));
    await press(t('result.moreGoals', { team: 'Spain' }));
    await expect.element(goalsOf('Spain')).toHaveValue('3');

    await bring({ asOf: secondsLater(1) });
    await expect.element(goalsOf('Spain')).toHaveValue('3');

    const newer = { home: 0, away: 1, updatedAt: secondsLater(5) };
    await bring({ asOf: secondsLater(6), days: daysWith({ ...picked, pick: newer }) });
    await expect.element(goalsOf('Spain')).toHaveValue('0');
  });

  it('keep a match that locks on show, fixed and marked', async () => {
    await show(daysWith(picked, missing));

    await bring({ days: daysWith({ ...picked, open: false }, { ...missing, open: false }) });

    expect(said(t('picks.locked')).elements()).toHaveLength(2);
    await expect.element(goalsOf('Spain')).toHaveValue('2');
    await expect.element(goalsOf('Spain')).toHaveAttribute('readonly');
    await expect
      .element(page.getByRole('button', { name: t('result.moreGoals', { team: 'Spain' }) }))
      .toBeDisabled();
    await expect.element(page.getByText(t('picks.missing', { count: 1 }))).not.toBeInTheDocument();
    await expect.element(page.getByText(t('picks.emptyTitle'))).not.toBeInTheDocument();
  });

  it('say what became of a pick that was on its way when its match locked', async () => {
    api.put.mockRejectedValue(new TypeError('Failed to fetch'));
    await show(daysWith(missing));
    await press(t('result.moreGoals', { team: 'Croatia' }));
    await expect.element(said(t('picks.unsaved'))).toBeVisible();

    await bring({ days: daysWith({ ...missing, open: false }) });

    await expect.element(said(t('picks.unsaved'))).toBeVisible();
  });

  it('ask for the page when the next match locks, by the clock of the server and not all at once', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    await show(
      daysWith(
        { ...picked, locksAt: secondsLater(120) },
        { ...missing, locksAt: secondsLater(60) },
        toPick(alsoTonight, { id: 'before', open: false, locksAt: secondsLater(-60) })
      )
    );

    await vi.advanceTimersByTimeAsync(60_999);
    expect(refresh).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(refresh).toHaveBeenCalledOnce();

    await bring({
      asOf: secondsLater(61),
      days: daysWith({ ...picked, locksAt: secondsLater(120) }, { ...missing, open: false }),
    });
    await vi.advanceTimersByTimeAsync(59_999);
    expect(refresh).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(1);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('ask at least once a day while the next lock is far away, and never once nothing is open', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const day = 86_400;
    await show(daysWith({ ...picked, locksAt: secondsLater(60 * day) }));

    await vi.advanceTimersByTimeAsync(day * 1000 - 1);
    expect(refresh).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(refresh).toHaveBeenCalledOnce();

    await bring({ asOf: secondsLater(day), days: daysWith({ ...picked, open: false }) });
    await vi.advanceTimersByTimeAsync(90 * day * 1000);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it('start afresh for a match whose teams have changed', async () => {
    await show(daysWith(picked));
    await press(t('result.moreGoals', { team: 'Spain' }));
    await expect.element(goalsOf('Spain')).toHaveValue('3');

    const italy = { id: 'italy', name: 'Italy' };
    await bring({ days: daysWith({ ...picked, away: italy, pick: null }) });

    await expect.element(goalsOf('Spain')).toHaveValue('');
    await expect.element(said(t('picks.none'))).toBeVisible();
  });
});
