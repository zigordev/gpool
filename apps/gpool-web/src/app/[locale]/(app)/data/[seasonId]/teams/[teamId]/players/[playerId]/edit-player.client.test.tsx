import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup, render } from '../../../../../../../../../../test/render.tsx';
import { euro, raya, simon, spain } from '../../../../../../../../../../test/seasons.ts';
import { textsIn } from '../../../../../../../../../../test/texts.ts';
import { teamPath } from '../../../../../../../../../lib/seasons.ts';
import { EditPlayer, RemovePlayer } from './edit-player.client.tsx';

const api = vi.hoisted(() => ({ update: vi.fn(), remove: vi.fn() }));
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));

vi.mock('../../../../../../../../../lib/browser-api.ts', () => ({
  browserApi: {
    useMutation: (method: string) => ({
      mutateAsync: method === 'delete' ? api.remove : api.update,
    }),
  },
}));
vi.mock('../../../../../../../../../i18n/navigation.ts', () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const t = textsIn('en');
const place = { seasonId: euro.id, teamId: spain.id };
const path = { params: { path: { playerId: simon.id } } };
const name = page.getByRole('textbox', { name: t('player.name') });
const number = page.getByRole('textbox', { name: t('player.shirtNumber') });
const save = page.getByRole('button', { name: t('player.save') });

describe('editing a player', () => {
  it('sends the name, the position and the number, and goes back to the team', async () => {
    api.update.mockResolvedValue(simon);
    await render(<EditPlayer {...place} player={simon} />);
    await expect.element(number).toHaveValue('23');

    await userEvent.fill(name, ' Unai Simón Mendibil ');
    await userEvent.click(page.getByRole('combobox', { name: t('player.position') }));
    await userEvent.click(page.getByRole('option', { name: t('positions.defender') }));
    await userEvent.fill(number, '1');
    await userEvent.click(save);

    await vi.waitFor(() => expect(router.push).toHaveBeenCalledWith(teamPath(euro.id, spain.id)));
    expect(api.update).toHaveBeenCalledWith({
      ...path,
      body: { name: 'Unai Simón Mendibil', position: 'defender', shirtNumber: 1 },
    });
    expect(router.refresh).toHaveBeenCalled();
  });

  it('takes no number while it is not known', async () => {
    api.update.mockResolvedValue(simon);
    await render(<EditPlayer {...place} player={simon} />);

    await userEvent.clear(number);
    await userEvent.click(save);

    await vi.waitFor(() =>
      expect(api.update).toHaveBeenCalledWith({
        ...path,
        body: { name: simon.name, position: 'goalkeeper', shirtNumber: null },
      })
    );
  });

  it('refuses what is no shirt number, and a missing name', async () => {
    await render(<EditPlayer {...place} player={raya} />);
    await expect.element(number).toHaveValue('');

    await userEvent.clear(name);
    await userEvent.fill(number, '0');
    await userEvent.click(save);

    await expect.element(page.getByText(t('fields.required'))).toBeVisible();
    await expect.element(page.getByText(t('fields.shirtNumber'))).toBeVisible();
    expect(api.update).not.toHaveBeenCalled();
  });

  it('puts what is taken beside its field, and any other failure below', async () => {
    await render(<EditPlayer {...place} player={simon} />);

    api.update.mockRejectedValueOnce({ status: 409, code: 'player.exists' });
    await userEvent.click(save);
    await expect.element(page.getByText(t('fields.playerExists'))).toBeVisible();
    await expect.element(name).toHaveFocus();

    api.update.mockRejectedValueOnce({ status: 409, code: 'player.number_taken' });
    await userEvent.click(save);
    await expect.element(page.getByText(t('fields.numberTaken'))).toBeVisible();
    await expect.element(number).toHaveFocus();

    api.update.mockRejectedValueOnce(new Error('offline'));
    await userEvent.click(save);
    await expect.element(page.getByRole('alert')).toHaveTextContent(t('player.failed'));
    expect(router.push).not.toHaveBeenCalled();
  });
});

describe('removing a player', () => {
  it('names the player and the team, removes the player and goes back', async () => {
    api.remove.mockResolvedValue(undefined);
    await render(<RemovePlayer {...place} player={simon} teamName="Spain" />);

    await userEvent.click(page.getByRole('button', { name: t('player.remove') }));
    await expect
      .element(page.getByText(t('player.removeQuestion', { player: simon.name, team: 'Spain' })))
      .toBeVisible();
    await userEvent.click(page.getByRole('button', { name: t('player.removeForGood') }));

    await vi.waitFor(() => expect(router.push).toHaveBeenCalledWith(teamPath(euro.id, spain.id)));
    expect(api.remove).toHaveBeenCalledWith(path);
    expect(router.refresh).toHaveBeenCalled();
  });

  it.each([
    [{ status: 409, code: 'player.in_results' }, 'player.inResults'],
    [new Error('offline'), 'player.removeFailed'],
  ] as const)('says why the player stays: %o', async (error, text) => {
    api.remove.mockRejectedValueOnce(error);
    await render(<RemovePlayer {...place} player={simon} teamName="Spain" />);

    await userEvent.click(page.getByRole('button', { name: t('player.remove') }));
    await userEvent.click(page.getByRole('button', { name: t('player.removeForGood') }));

    await expect.element(page.getByText(t(text))).toBeVisible();
    expect(router.push).not.toHaveBeenCalled();
  });
});
