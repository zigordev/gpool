import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup, render } from '../../../../../../../../../test/render.tsx';
import { euro, league, spain } from '../../../../../../../../../test/seasons.ts';
import { textsIn } from '../../../../../../../../../test/texts.ts';
import { groupsOf, teamPath } from '../../../../../../../../lib/seasons.ts';
import { EditTeam, RemoveTeam } from './edit-team.client.tsx';

const api = vi.hoisted(() => ({ update: vi.fn(), remove: vi.fn() }));
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));

vi.mock('../../../../../../../../lib/browser-api.ts', () => ({
  browserApi: {
    useMutation: (method: string) => ({
      mutateAsync: method === 'delete' ? api.remove : api.update,
    }),
  },
}));
vi.mock('../../../../../../../../i18n/navigation.ts', () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const t = textsIn('en');
const groups = groupsOf(euro);
const path = { params: { path: { teamId: spain.id } } };
const field = (name: string) => page.getByRole('textbox', { name });
const save = page.getByRole('button', { name: t('team.save') });
const form = <EditTeam seasonId={euro.id} team={spain} groups={groups} />;

describe('editing a team', () => {
  it('sends its names, leaves its group alone and goes back to the team', async () => {
    api.update.mockResolvedValue(spain);
    await render(form);

    await userEvent.fill(field(t('team.nameEs')), 'España sub-21');
    await userEvent.click(save);

    await vi.waitFor(() => expect(router.push).toHaveBeenCalledWith(teamPath(euro.id, spain.id)));
    expect(api.update).toHaveBeenCalledWith({
      ...path,
      body: { names: { en: 'Spain', es: 'España sub-21' } },
    });
    expect(router.refresh).toHaveBeenCalled();
  });

  it('moves it to another group', async () => {
    api.update.mockResolvedValue(spain);
    await render(form);

    await userEvent.click(page.getByRole('combobox', { name: t('team.group') }));
    await userEvent.click(page.getByRole('option', { name: t('season.group', { name: 'B' }) }));
    await userEvent.click(save);

    await vi.waitFor(() =>
      expect(api.update).toHaveBeenCalledWith({
        ...path,
        body: { names: spain.names, groupId: groups[1]?.id },
      })
    );
  });

  it('puts a name that is taken beside its field, and any other failure below', async () => {
    api.update.mockRejectedValueOnce({ status: 409, code: 'team.exists' });
    await render(form);

    await userEvent.click(save);
    await expect.element(page.getByText(t('fields.teamExists'))).toBeVisible();
    await expect.element(field(t('team.nameEn'))).toHaveFocus();

    api.update.mockRejectedValueOnce({ status: 409, code: 'team.has_matches' });
    await userEvent.click(save);
    await expect.element(page.getByRole('alert')).toHaveTextContent(t('team.hasMatches'));

    api.update.mockRejectedValueOnce(new Error('offline'));
    await userEvent.click(save);
    await expect.element(page.getByRole('alert')).toHaveTextContent(t('team.failed'));
    expect(router.push).not.toHaveBeenCalled();
  });

  it('offers no group in a season that has none by name', async () => {
    const [team] = league.teams;
    if (team === undefined) {
      throw new Error('the league has no team');
    }
    await render(<EditTeam seasonId={league.id} team={team} groups={groupsOf(league)} />);

    await expect.element(field(t('team.nameEn'))).toHaveValue('Athletic Club');
    await expect.element(page.getByRole('combobox')).not.toBeInTheDocument();
  });
});

describe('removing a team', () => {
  it('names it, removes it and goes back to the season', async () => {
    api.remove.mockResolvedValue(undefined);
    await render(<RemoveTeam seasonId={euro.id} teamId={spain.id} name="Spain" />);

    await userEvent.click(page.getByRole('button', { name: t('team.remove') }));
    await expect.element(page.getByText(t('team.removeQuestion', { team: 'Spain' }))).toBeVisible();
    await userEvent.click(page.getByRole('button', { name: t('team.removeForGood') }));

    await vi.waitFor(() => expect(router.push).toHaveBeenCalledWith(`/data/${euro.id}`));
    expect(api.remove).toHaveBeenCalledWith(path);
    expect(router.refresh).toHaveBeenCalled();
  });

  it.each([
    [{ status: 409, code: 'team.has_matches' }, 'team.hasMatches'],
    [new Error('offline'), 'team.removeFailed'],
  ] as const)('says why the team stays: %o', async (error, text) => {
    api.remove.mockRejectedValueOnce(error);
    await render(<RemoveTeam seasonId={euro.id} teamId={spain.id} name="Spain" />);

    await userEvent.click(page.getByRole('button', { name: t('team.remove') }));
    await userEvent.click(page.getByRole('button', { name: t('team.removeForGood') }));

    await expect.element(page.getByText(t(text))).toBeVisible();
    expect(router.push).not.toHaveBeenCalled();
  });
});
