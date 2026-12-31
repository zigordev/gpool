import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup, render } from '../../../../../../../test/render.tsx';
import { euro } from '../../../../../../../test/seasons.ts';
import { textsIn } from '../../../../../../../test/texts.ts';
import { DeleteSeason, EditSeason } from './edit-season.client.tsx';

const api = vi.hoisted(() => ({ update: vi.fn(), remove: vi.fn() }));
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));

vi.mock('../../../../../../lib/browser-api.ts', () => ({
  browserApi: {
    useMutation: (method: string) => ({
      mutateAsync: method === 'delete' ? api.remove : api.update,
    }),
  },
}));
vi.mock('../../../../../../i18n/navigation.ts', () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const t = textsIn('en');
const field = (name: string) => page.getByRole('textbox', { name });
const save = page.getByRole('button', { name: t('seasonForm.save') });
const path = { params: { path: { seasonId: euro.id } } };
const form = <EditSeason id={euro.id} name={euro.name} names={euro.competition.names} />;

describe('editing a season', () => {
  it('sends the names, and goes back to the season', async () => {
    api.update.mockResolvedValue(euro);
    await render(form);

    await userEvent.fill(field(t('seasonForm.nameEn')), 'EURO');
    await userEvent.click(save);

    await vi.waitFor(() => expect(router.push).toHaveBeenCalledWith(`/data/${euro.id}`));
    expect(api.update).toHaveBeenCalledWith({
      ...path,
      body: { competitionNames: { en: 'EURO', es: 'Eurocopa' }, name: '2028' },
    });
    expect(router.refresh).toHaveBeenCalled();
  });

  it('asks for a name that was emptied', async () => {
    await render(form);

    await userEvent.clear(field(t('seasonForm.season')));
    await userEvent.click(save);

    await expect.element(page.getByText(t('fields.required'))).toBeVisible();
    expect(api.update).not.toHaveBeenCalled();
  });

  it.each([
    ['competition.exists', 'fields.competitionExists', 'seasonForm.nameEn'],
    ['season.exists', 'fields.seasonExists', 'seasonForm.season'],
  ] as const)('puts %s beside the field it is about', async (code, text, label) => {
    api.update.mockRejectedValue({ status: 409, code });
    await render(form);

    await userEvent.click(save);

    await expect.element(page.getByText(t(text))).toBeVisible();
    await expect.element(field(t(label))).toHaveFocus();
  });

  it('says so when nothing was saved', async () => {
    api.update.mockRejectedValue(new Error('offline'));
    await render(form);

    await userEvent.click(save);

    await expect.element(page.getByRole('alert')).toHaveTextContent(t('seasonForm.failed'));
    expect(router.push).not.toHaveBeenCalled();
  });
});

describe('deleting a season', () => {
  it('names it, deletes it for good and goes back to the list', async () => {
    api.remove.mockResolvedValue(undefined);
    await render(<DeleteSeason id={euro.id} title="EURO 2028" />);

    await userEvent.click(page.getByRole('button', { name: t('seasonForm.delete') }));
    await expect
      .element(page.getByText(t('seasonForm.deleteQuestion', { season: 'EURO 2028' })))
      .toBeVisible();
    await userEvent.click(page.getByRole('button', { name: t('seasonForm.deleteForGood') }));

    await vi.waitFor(() => expect(router.push).toHaveBeenCalledWith('/data'));
    expect(api.remove).toHaveBeenCalledWith(path);
    expect(router.refresh).toHaveBeenCalled();
  });

  it('says that pools follow it, and keeps it', async () => {
    api.remove.mockRejectedValue({ status: 409, code: 'season.has_pools' });
    await render(<DeleteSeason id={euro.id} title="EURO 2028" />);

    await userEvent.click(page.getByRole('button', { name: t('seasonForm.delete') }));
    await userEvent.click(page.getByRole('button', { name: t('seasonForm.deleteForGood') }));

    await expect.element(page.getByText(t('seasonForm.hasPools'))).toBeVisible();
    expect(router.push).not.toHaveBeenCalled();
  });
});
