import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup, render } from '../../../../../../../../../../test/render.tsx';
import { euro, pedri, raya, simon, spain } from '../../../../../../../../../../test/seasons.ts';
import { textsIn } from '../../../../../../../../../../test/texts.ts';
import {
  type Player,
  type PlayersReading,
  teamPath,
} from '../../../../../../../../../lib/seasons.ts';
import { AddPlayers } from './add-players.client.tsx';

const api = vi.hoisted(() => ({ read: vi.fn(), add: vi.fn() }));
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));

vi.mock('../../../../../../../../../lib/browser-api.ts', () => ({
  browserApi: {
    useMutation: (_method: string, path: string) => ({
      mutateAsync: path.endsWith('/read-players') ? api.read : api.add,
    }),
  },
}));
vi.mock('../../../../../../../../../i18n/navigation.ts', () => ({
  useRouter: () => router,
  Link: 'a',
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const t = textsIn('en');
const params = { path: { teamId: spain.id } };
const form = <AddPlayers seasonId={euro.id} teamId={spain.id} />;
const read = ({ name, position, shirtNumber }: Player) => ({ name, position, shirtNumber });

async function checkThe(reading: PlayersReading, text = '23 GK Unai Simón'): Promise<void> {
  api.read.mockResolvedValueOnce(reading);
  await userEvent.fill(page.getByRole('textbox', { name: t('playerList.label') }), text);
  await userEvent.click(page.getByRole('button', { name: t('pasteList.check') }));
}

describe('adding players from a list', () => {
  it('shows what the API understood, by position, and saves it on the next click', async () => {
    api.add.mockResolvedValue({ items: [] });
    await render(form);
    await expect.element(page.getByText(t('playerList.hint'))).toBeVisible();
    const players = [read(pedri), read(simon), read(raya)];

    await checkThe({ players, problems: [] }, 'a table');

    await expect
      .element(page.getByRole('status'))
      .toHaveTextContent(t('playerList.ready', { count: 3 }));
    expect(
      page
        .getByRole('heading', { level: 3 })
        .elements()
        .map((heading) => heading.textContent)
    ).toEqual([t('positions.goalkeepers'), t('positions.midfielders')]);
    expect(
      page
        .getByRole('listitem')
        .elements()
        .map((item) => item.textContent)
    ).toEqual(['23Unai Simón', 'David Raya', '20Pedri']);
    expect(page.getByRole('listitem').getByRole('link').elements()).toEqual([]);
    expect(api.read).toHaveBeenCalledWith({ params, body: { text: 'a table' } });

    await userEvent.click(page.getByRole('button', { name: t('playerList.save', { count: 3 }) }));

    await vi.waitFor(() => expect(router.push).toHaveBeenCalledWith(teamPath(euro.id, spain.id)));
    expect(api.add).toHaveBeenCalledWith({ params, body: { players } });
    expect(router.refresh).toHaveBeenCalled();
  });

  it('says in words what each line lacks', async () => {
    await render(form);

    await checkThe({
      players: [],
      problems: [
        { line: 1, text: 'Reserves', code: 'position_unknown' },
        { line: 2, text: 'Pedri', code: 'position_missing' },
        { line: 3, text: 'Unai Simón', code: 'player_twice' },
        { line: 4, text: 'David Raya', code: 'number_twice' },
        { line: 5, text: '12 GK', code: 'name_missing' },
        { line: 6, text: 'xxx', code: 'name_too_long' },
      ],
    });

    const lines = page.getByRole('alert').getByRole('listitem');
    await expect.element(lines.first()).toBeVisible();
    expect(lines.elements().map((item) => item.textContent)).toEqual([
      t('playerList.positionUnknown', { line: 1, text: 'Reserves' }),
      t('playerList.positionMissing', { line: 2, text: 'Pedri' }),
      t('playerList.playerTwice', { line: 3, text: 'Unai Simón' }),
      t('playerList.numberTwice', { line: 4, text: 'David Raya' }),
      t('playerList.nameMissing', { line: 5, text: '12 GK' }),
      t('pasteList.nameTooLong', { line: 6, text: 'xxx' }),
    ]);
  });

  it.each([
    [{ status: 409, code: 'player.exists' }, 'playerList.taken'],
    [{ status: 409, code: 'player.number_taken' }, 'playerList.taken'],
    [new Error('offline'), 'pasteList.saveFailed'],
  ] as const)('says so when the players were not saved: %o', async (error, text) => {
    api.add.mockRejectedValue(error);
    await render(form);
    await checkThe({ players: [read(simon)], problems: [] });

    await userEvent.click(page.getByRole('button', { name: t('playerList.save', { count: 1 }) }));

    await expect.element(page.getByRole('alert')).toHaveTextContent(t(text));
    expect(router.push).not.toHaveBeenCalled();
  });
});
