import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup, render } from '../../../../../../../test/render.tsx';
import { euro, league, portugal, spain } from '../../../../../../../test/seasons.ts';
import { textsIn } from '../../../../../../../test/texts.ts';
import { groupsOf, type TeamsReading } from '../../../../../../lib/seasons.ts';
import { AddTeams } from './add-teams.client.tsx';

const api = vi.hoisted(() => ({ read: vi.fn(), add: vi.fn() }));
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));

vi.mock('../../../../../../lib/browser-api.ts', () => ({
  browserApi: {
    useMutation: (_method: string, path: string) => ({
      mutateAsync: path.endsWith('/read-teams') ? api.read : api.add,
      isPending: false,
    }),
  },
}));
vi.mock('../../../../../../i18n/navigation.ts', () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const t = textsIn('en');
const params = { path: { seasonId: euro.id } };
const groups = groupsOf(euro);
const list = page.getByRole('textbox', { name: t('teamList.label') });
const check = page.getByRole('button', { name: t('teamList.check') });
const read = (of: { groupId: string | null; names: typeof spain.names }, country = true) => ({
  groupId: of.groupId,
  names: of.names,
  country,
});

async function checkThe(reading: TeamsReading, text = 'A: España, Portugal'): Promise<void> {
  api.read.mockResolvedValueOnce(reading);
  await userEvent.fill(list, text);
  await userEvent.click(check);
}

describe('adding teams from a list', () => {
  it('asks for a list, and says how to write one', async () => {
    await render(<AddTeams seasonId={euro.id} groups={groups} />);
    await expect.element(page.getByText(t('teamList.hintGroups'))).toBeVisible();

    await userEvent.click(check);

    await expect.element(page.getByText(t('fields.required'))).toBeVisible();
    expect(api.read).not.toHaveBeenCalled();
  });

  it('shows what the API understood, by group, and saves it on the next click', async () => {
    api.add.mockResolvedValue({ items: [] });
    await render(<AddTeams seasonId={euro.id} groups={groups} />);

    await checkThe({ teams: [read(spain), read(portugal)], problems: [] });

    await expect
      .element(page.getByRole('status'))
      .toHaveTextContent(t('teamList.ready', { count: 2 }));
    await expect.element(page.getByRole('heading', { level: 3, name: 'Group A' })).toBeVisible();
    expect(page.getByRole('heading', { level: 3 }).elements()).toHaveLength(1);
    expect(
      page
        .getByRole('listitem')
        .elements()
        .map((item) => item.textContent)
    ).toEqual(['SpainEspaña', 'Portugal']);
    await expect.element(page.getByText(t('teamList.unknownHint'))).not.toBeInTheDocument();
    expect(api.read).toHaveBeenCalledWith({ params, body: { text: 'A: España, Portugal' } });
    expect(api.add).not.toHaveBeenCalled();

    await userEvent.click(page.getByRole('button', { name: t('teamList.save', { count: 2 }) }));

    await vi.waitFor(() => expect(router.push).toHaveBeenCalledWith(`/data/${euro.id}`));
    expect(api.add).toHaveBeenCalledWith({
      params,
      body: {
        teams: [
          { groupId: spain.groupId, names: spain.names },
          { groupId: portugal.groupId, names: portugal.names },
        ],
      },
    });
    expect(router.refresh).toHaveBeenCalled();
  });

  it('marks a name that is no country, because it may be a slip', async () => {
    await render(<AddTeams seasonId={euro.id} groups={groups} />);

    await checkThe({
      teams: [read({ ...spain, names: { en: 'Spian', es: 'Spian' } }, false)],
      problems: [],
    });

    await expect.element(page.getByRole('listitem').getByText('Spian')).toBeVisible();
    await expect.element(page.getByText(t('teamList.unknown'), { exact: true })).toBeVisible();
    await expect.element(page.getByText(t('teamList.unknownHint'))).toBeVisible();
    await expect
      .element(page.getByRole('button', { name: t('teamList.save', { count: 1 }) }))
      .toBeVisible();
  });

  it('names every line that needs a change, and offers no way to save the rest', async () => {
    await render(<AddTeams seasonId={euro.id} groups={groups} />);

    await checkThe({
      teams: [read(spain)],
      problems: [
        { line: 1, text: 'Italy', code: 'group_missing' },
        { line: 2, text: 'Z', code: 'group_unknown' },
        { line: 3, text: 'Croatia', code: 'group_full' },
        { line: 4, text: 'España', code: 'team_twice' },
        { line: 5, text: 'xxx', code: 'name_too_long' },
      ],
    });

    const alert = page.getByRole('alert');
    await expect.element(alert.getByText(t('teamList.problems', { count: 5 }))).toBeVisible();
    expect(
      alert
        .getByRole('listitem')
        .elements()
        .map((item) => item.textContent)
    ).toEqual([
      t('teamList.groupMissing', { line: 1, text: 'Italy' }),
      t('teamList.groupUnknown', { line: 2, text: 'Z' }),
      t('teamList.groupFull', { line: 3, text: 'Croatia' }),
      t('teamList.teamTwice', { line: 4, text: 'España' }),
      t('teamList.nameTooLong', { line: 5, text: 'xxx' }),
    ]);
    await expect
      .element(page.getByRole('button', { name: t('teamList.save', { count: 1 }) }))
      .not.toBeInTheDocument();
  });

  it('forgets what it read as soon as the list changes', async () => {
    await render(<AddTeams seasonId={euro.id} groups={groups} />);
    await checkThe({ teams: [read(spain)], problems: [] });
    await expect.element(page.getByRole('status')).toBeVisible();

    await userEvent.type(list, '!');

    await expect.element(page.getByRole('status')).not.toBeInTheDocument();
  });

  it('says when a list holds no team at all', async () => {
    await render(<AddTeams seasonId={euro.id} groups={groups} />);

    await checkThe({ teams: [], problems: [] }, 'A:');

    await expect.element(page.getByRole('alert')).toHaveTextContent(t('teamList.nothing'));
  });

  it('says so when the list could not be checked', async () => {
    api.read.mockRejectedValue(new Error('offline'));
    await render(<AddTeams seasonId={euro.id} groups={groups} />);

    await userEvent.fill(list, 'A: Spain');
    await userEvent.click(check);

    await expect.element(page.getByRole('alert')).toHaveTextContent(t('teamList.failed'));
  });

  it.each([
    [{ status: 409, code: 'team.exists' }, 'teamList.taken'],
    [new Error('offline'), 'teamList.saveFailed'],
  ] as const)('says so when the teams were not saved: %o', async (error, text) => {
    api.add.mockRejectedValue(error);
    await render(<AddTeams seasonId={euro.id} groups={groups} />);
    await checkThe({ teams: [read(spain)], problems: [] });

    await userEvent.click(page.getByRole('button', { name: t('teamList.save', { count: 1 }) }));

    await expect.element(page.getByRole('alert')).toHaveTextContent(t(text));
    expect(router.push).not.toHaveBeenCalled();
  });

  it('speaks of no group where a season has none by name', async () => {
    await render(<AddTeams seasonId={league.id} groups={groupsOf(league)} />, 'es');
    const es = textsIn('es');
    await expect.element(page.getByText(es('teamList.hint'), { exact: true })).toBeVisible();

    api.read.mockResolvedValueOnce({
      teams: league.teams.map((team) => read(team, false)),
      problems: [],
    });
    await userEvent.fill(page.getByRole('textbox'), 'Athletic Club');
    await userEvent.click(page.getByRole('button', { name: es('teamList.check') }));

    await expect.element(page.getByText('Athletic Club', { exact: true })).toBeVisible();
    await expect.element(page.getByText('Real Unión', { exact: true })).toBeVisible();
    expect(page.getByRole('heading', { level: 3 }).elements()).toHaveLength(0);
  });
});
