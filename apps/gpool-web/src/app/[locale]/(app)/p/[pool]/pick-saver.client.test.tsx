import { act, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { croatia, hungary } from '../../../../../../test/picks.ts';
import { office } from '../../../../../../test/pools.ts';
import { cleanup, render } from '../../../../../../test/render.tsx';
import { textsIn } from '../../../../../../test/texts.ts';
import { type PickTarget, pickKey } from '../../../../../lib/picks.ts';
import type { Score } from '../../../../../lib/results.ts';
import { PickSaver, usePickSaving } from './pick-saver.client.tsx';

const api = vi.hoisted(() => ({ useMutation: vi.fn(), put: vi.fn() }));
const refresh = vi.hoisted(() => vi.fn());

vi.mock('../../../../../lib/browser-api.ts', () => ({
  browserApi: { useMutation: api.useMutation.mockReturnValue({ mutateAsync: api.put }) },
}));
vi.mock('./live-pool.client.tsx', () => ({ usePoolRefresh: () => refresh }));

const target: PickTarget = {
  matchId: '01938c2e-0000-7000-8000-0000000000d6',
  homeTeamId: croatia.id,
  awayTeamId: hungary.id,
  title: 'Croatia – Hungary',
};
const updatedAt = '2028-06-14T16:00:01.000Z';

let put: (goals: Score) => Promise<void>;
let leave: () => Promise<void>;

function Picking() {
  const saving = usePickSaving();
  put = async (goals) => act(async () => saving.put(target, goals));
  const entry = saving.entries.get(pickKey(target));
  return (
    <output>
      {entry === undefined
        ? 'nothing entered'
        : `${entry.value.home}-${entry.value.away} ${entry.state}`}
    </output>
  );
}

function Stage() {
  const [inPool, enter] = useState(true);
  leave = async () => act(async () => enter(false));
  return inPool ? (
    <PickSaver poolId={office.id}>
      <Picking />
    </PickSaver>
  ) : (
    <p>another page</p>
  );
}

const picking = page.getByRole('status').filter({ hasText: /entered|saving|saved/ });

beforeEach(async () => {
  api.put.mockImplementation(async ({ body: { home, away } }) => ({
    matchId: target.matchId,
    home,
    away,
    updatedAt,
  }));
  await render(<Stage />);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  api.put.mockReset();
  refresh.mockClear();
});

describe('saving a pick', () => {
  it('sends the goals with the two teams they are for, even while the page goes away or there is no network', async () => {
    await expect.element(picking).toHaveTextContent('nothing entered');

    await put({ home: 2, away: 0 });

    await expect.element(picking).toHaveTextContent('2-0 saved');
    expect(api.useMutation).toHaveBeenCalledWith(
      'put',
      '/api/v1/pools/{poolId}/score-picks/{matchId}',
      { networkMode: 'always' }
    );
    expect(api.put).toHaveBeenCalledExactlyOnceWith({
      params: { path: { poolId: office.id, matchId: target.matchId } },
      body: { homeTeamId: croatia.id, awayTeamId: hungary.id, home: 2, away: 0 },
      keepalive: true,
      signal: expect.any(AbortSignal),
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it.each([
    ['nothing answers', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['the answer is empty', () => Promise.resolve(undefined)],
    ['the API is busy', () => Promise.reject({ status: 503, code: 'any' })],
  ])(
    'keeps the pick when %s, and sends it again at once when the network is back',
    async (_when, answer) => {
      api.put.mockImplementationOnce(answer);
      await put({ home: 1, away: 1 });
      await expect.element(picking).toHaveTextContent('1-1 unsaved');

      window.dispatchEvent(new Event('online'));

      await expect.element(picking).toHaveTextContent('1-1 saved');
      expect(api.put).toHaveBeenCalledTimes(2);
      expect(refresh).not.toHaveBeenCalled();
    }
  );

  it('sends what waits when the person turns to another app', async () => {
    api.put.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await put({ home: 1, away: 1 });
    await expect.element(picking).toHaveTextContent('1-1 unsaved');

    document.dispatchEvent(new Event('visibilitychange'));

    await expect.element(picking).toHaveTextContent('1-1 saved');
  });
});

describe('a pick that the API refuses', () => {
  it.each([
    ['pick.locked', 'picks.isLocked'],
    ['match.teams_changed', 'picks.hasChanged'],
    ['match.not_found', 'picks.hasChanged'],
    ['auth.unauthenticated', 'picks.isLost'],
  ] as const)(
    'is given up with the reason for %s, and the page is asked for again',
    async (code, reason) => {
      api.put.mockRejectedValue({ status: 409, code });

      await put({ home: 1, away: 1 });

      const t = textsIn('en');
      await expect.element(page.getByText(t(reason, { match: target.title }))).toBeVisible();
      await expect.element(picking).toHaveTextContent('nothing entered');
      expect(api.put).toHaveBeenCalledOnce();
      expect(refresh).toHaveBeenCalledOnce();
    }
  );

  it('goes back to the last one saved', async () => {
    await put({ home: 2, away: 0 });
    await expect.element(picking).toHaveTextContent('2-0 saved');
    api.put.mockRejectedValue({ status: 409, code: 'pick.locked' });

    await put({ home: 3, away: 0 });

    await expect.element(picking).toHaveTextContent('2-0 saved');
  });
});

describe('a pick on its way when the person leaves the pool', () => {
  const t = textsIn('en');

  it('still says that it is refused, and asks for no page any more', async () => {
    const { promise, reject } = Promise.withResolvers<never>();
    api.put.mockReturnValue(promise);
    await put({ home: 1, away: 1 });

    await leave();
    await act(async () => reject({ status: 409, code: 'pick.locked' }));

    await expect
      .element(page.getByText(t('picks.isLocked', { match: target.title })))
      .toBeVisible();
    expect(refresh).not.toHaveBeenCalled();
  });

  it('is sent once more when it waited, and is given up when nothing answers', async () => {
    api.put.mockRejectedValue(new TypeError('Failed to fetch'));
    await put({ home: 1, away: 1 });
    await expect.element(picking).toHaveTextContent('1-1 unsaved');

    await leave();

    await expect.element(page.getByText(t('picks.isLost', { match: target.title }))).toBeVisible();
    expect(api.put).toHaveBeenCalledTimes(2);
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe('a part of a page that saves picks', () => {
  it('fails at once without a saver around it', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await expect(render(<Picking />)).rejects.toThrow('usePickSaving needs a PickSaver around it');

    quiet.mockRestore();
  });
});
