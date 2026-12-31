import { act, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { groupId, matchId, teamId } from '../../../../../../test/brackets.ts';
import { office } from '../../../../../../test/pools.ts';
import { cleanup, render } from '../../../../../../test/render.tsx';
import { textsIn } from '../../../../../../test/texts.ts';
import { BracketSaver, type BracketSaving, useBracketSaving } from './bracket-saver.client.tsx';

const api = vi.hoisted(() => ({ useMutation: vi.fn(), group: vi.fn(), winner: vi.fn() }));
const refresh = vi.hoisted(() => vi.fn());

vi.mock('../../../../../lib/browser-api.ts', () => ({
  browserApi: { useMutation: api.useMutation },
}));
vi.mock('./live-pool.client.tsx', () => ({ usePoolRefresh: () => refresh }));

const t = textsIn('en');
const updatedAt = '2028-06-08T16:00:01.000Z';
const [group, final] = [groupId('A'), matchId(52)];
const [spain, italy] = [teamId('Spain'), teamId('Italy')];
const order = { teamIds: [spain, null, null, null], wildCard: true };

let saving: BracketSaving;
let leave: () => Promise<void>;

function Filling() {
  saving = useBracketSaving();
  const { groups, winners } = saving.entries;
  const states = [groups.get(group), winners.get(final)].map((entry) => entry?.state ?? 'nothing');
  return <output>{states.join(' ')}</output>;
}

function Stage() {
  const [inPool, enter] = useState(true);
  leave = async () => act(async () => enter(false));
  return inPool ? (
    <BracketSaver poolId={office.id}>
      <Filling />
    </BracketSaver>
  ) : (
    <p>another page</p>
  );
}

const filling = page.getByRole('status').filter({ hasText: /nothing|saving|saved/ });
const putGroup = async (value = order) => act(async () => saving.putGroup(group, value));
const putWinner = async (value = spain) => act(async () => saving.putWinner(final, value));

beforeEach(async () => {
  api.useMutation.mockImplementation((_method: string, path: string) => ({
    mutateAsync: path.includes('group-picks') ? api.group : api.winner,
  }));
  api.group.mockImplementation(async ({ body }) => ({ groupId: group, ...body, updatedAt }));
  api.winner.mockImplementation(async ({ body }) => ({ matchId: final, ...body, updatedAt }));
  await render(<Stage />);
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('saving a bracket', () => {
  it('sends one group or one winner at a time, even while the page goes away or there is no network', async () => {
    await expect.element(filling).toHaveTextContent('nothing nothing');

    await putGroup();
    await expect.element(filling).toHaveTextContent('saved nothing');
    await putWinner();
    await expect.element(filling).toHaveTextContent('saved saved');

    const always = { networkMode: 'always' };
    const paths = '/api/v1/pools/{poolId}';
    expect(api.useMutation).toHaveBeenCalledWith('put', `${paths}/group-picks/{groupId}`, always);
    expect(api.useMutation).toHaveBeenCalledWith('put', `${paths}/winner-picks/{matchId}`, always);
    const leaving = { keepalive: true, signal: expect.any(AbortSignal) };
    expect(api.group).toHaveBeenCalledExactlyOnceWith({
      params: { path: { poolId: office.id, groupId: group } },
      body: order,
      ...leaving,
    });
    expect(api.winner).toHaveBeenCalledExactlyOnceWith({
      params: { path: { poolId: office.id, matchId: final } },
      body: { teamId: spain },
      ...leaving,
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it('keeps what gets no answer, and sends it again when the network is back', async () => {
    api.group.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    api.winner.mockResolvedValueOnce(undefined);
    await putGroup();
    await putWinner();
    await expect.element(filling).toHaveTextContent('unsaved unsaved');

    window.dispatchEvent(new Event('online'));

    await expect.element(filling).toHaveTextContent('saved saved');
    expect(api.group).toHaveBeenCalledTimes(2);
    expect(api.winner).toHaveBeenCalledTimes(2);
  });
});

describe('a change to the bracket that the API refuses', () => {
  it.each([
    ['bracket.locked', 'bracket.isLocked'],
    ['bracket.teams_changed', 'bracket.hasChanged'],
    ['group.not_found', 'bracket.hasChanged'],
    ['match.not_found', 'bracket.hasChanged'],
    ['auth.unauthenticated', 'bracket.isLost'],
  ] as const)(
    'is given up with the reason for %s, and the page is asked for again',
    async (code, reason) => {
      api.group.mockRejectedValue({ status: 409, code });

      await putGroup();

      await expect.element(page.getByText(t(reason))).toBeVisible();
      await expect.element(filling).toHaveTextContent('nothing nothing');
      expect(api.group).toHaveBeenCalledOnce();
      expect(refresh).toHaveBeenCalledOnce();
    }
  );

  it('says the same thing only once when several are refused together', async () => {
    api.group.mockRejectedValue({ status: 409, code: 'bracket.locked' });
    api.winner.mockRejectedValue({ status: 409, code: 'bracket.locked' });

    await putGroup();
    await putWinner();

    await expect.element(filling).toHaveTextContent('nothing nothing');
    await vi.waitFor(() =>
      expect(page.getByText(t('bracket.isLocked')).elements()).toHaveLength(1)
    );
  });

  it('goes back to the last winner saved', async () => {
    await putWinner();
    api.winner.mockRejectedValue({ status: 409, code: 'bracket.teams_changed' });

    await putWinner(italy);

    await expect.element(filling).toHaveTextContent('nothing saved');
    expect(saving.entries.winners.get(final)?.value).toBe(spain);
  });

  it('is still told when the person has left the pool, and no page is asked for any more', async () => {
    const { promise, reject } = Promise.withResolvers<never>();
    api.winner.mockReturnValue(promise);
    await putWinner();

    await leave();
    await act(async () => reject({ status: 409, code: 'bracket.locked' }));

    await expect.element(page.getByText(t('bracket.isLocked'))).toBeVisible();
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe('a part of a page that fills in a bracket', () => {
  it('fails at once without a saver around it', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await expect(render(<Filling />)).rejects.toThrow(
      'useBracketSaving needs a BracketSaver around it'
    );

    quiet.mockRestore();
  });
});
