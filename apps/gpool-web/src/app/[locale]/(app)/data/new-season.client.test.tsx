import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup, render } from '../../../../../test/render.tsx';
import { euro } from '../../../../../test/seasons.ts';
import { textsIn } from '../../../../../test/texts.ts';
import { NewSeason } from './new-season.client.tsx';

const api = vi.hoisted(() => ({ create: vi.fn() }));
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));

vi.mock('../../../../lib/browser-api.ts', () => ({
  browserApi: { useMutation: () => ({ mutateAsync: api.create }) },
}));
vi.mock('../../../../i18n/navigation.ts', () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const t = textsIn('en');
const field = (name: string) => page.getByRole('textbox', { name });
const add = page.getByRole('button', { name: t('seasonForm.add') });

async function fill(): Promise<void> {
  await userEvent.fill(field(t('seasonForm.nameEn')), ' World Cup ');
  await userEvent.fill(field(t('seasonForm.nameEs')), 'Mundial');
  await userEvent.fill(field(t('seasonForm.season')), '2030');
}

describe('adding a competition', () => {
  it('asks for its names and its season before it sends anything', async () => {
    await render(<NewSeason />);

    await userEvent.click(add);

    await vi.waitFor(() => expect(page.getByText(t('fields.required')).elements()).toHaveLength(3));
    expect(api.create).not.toHaveBeenCalled();
  });

  it('sends the names, the size and the third-place match, and opens the season', async () => {
    api.create.mockResolvedValue({ id: euro.id });
    await render(<NewSeason />);
    await expect.element(page.getByRole('radio', { name: t('seasonForm.teams24') })).toBeChecked();

    await fill();
    await userEvent.click(page.getByText(t('seasonForm.teams48')));
    await userEvent.click(page.getByRole('checkbox', { name: t('seasonForm.thirdPlace') }));
    await userEvent.click(add);

    await vi.waitFor(() => expect(router.push).toHaveBeenCalledWith(`/data/${euro.id}`));
    expect(api.create).toHaveBeenCalledWith({
      body: {
        competitionNames: { en: 'World Cup', es: 'Mundial' },
        name: '2030',
        format: { teams: 48, thirdPlace: true },
      },
    });
    expect(router.refresh).toHaveBeenCalled();
  });

  it.each([
    ['competition.exists', 'fields.competitionExists', 'seasonForm.nameEn'],
    ['season.exists', 'fields.seasonExists', 'seasonForm.season'],
  ] as const)('puts %s beside the field it is about', async (code, text, label) => {
    api.create.mockRejectedValue({ status: 409, code });
    await render(<NewSeason />);

    await fill();
    await userEvent.click(add);

    await expect.element(page.getByText(t(text))).toBeVisible();
    await expect.element(field(t(label))).toHaveFocus();
    await expect.element(field(t(label))).toHaveAttribute('aria-invalid', 'true');
    expect(router.push).not.toHaveBeenCalled();
  });

  it('says so when nothing was saved, and sends it again on the next try', async () => {
    api.create.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ id: euro.id });
    await render(<NewSeason />);

    await fill();
    await userEvent.click(add);
    await expect.element(page.getByRole('alert')).toHaveTextContent(t('seasonForm.failed'));
    await userEvent.click(add);

    await vi.waitFor(() => expect(router.push).toHaveBeenCalledWith(`/data/${euro.id}`));
    await expect.element(page.getByRole('alert')).not.toBeInTheDocument();
  });
});

describe('adding another season', () => {
  it('keeps the competition and starts from its format', async () => {
    api.create.mockResolvedValue({ id: euro.id });
    await render(
      <NewSeason start={{ competition: euro.competition, size: '16', thirdPlace: true }} />
    );
    await expect.element(field(t('seasonForm.nameEn'))).not.toBeInTheDocument();

    await userEvent.fill(field(t('seasonForm.season')), '2032');
    await userEvent.click(add);

    await vi.waitFor(() =>
      expect(api.create).toHaveBeenCalledWith({
        body: {
          competitionId: euro.competition.id,
          name: '2032',
          format: { teams: 16, thirdPlace: true },
        },
      })
    );
  });

  it('offers 24 teams when the other season has a size of its own', async () => {
    await render(
      <NewSeason start={{ competition: euro.competition, size: undefined, thirdPlace: false }} />
    );

    await expect.element(page.getByRole('radio', { name: t('seasonForm.teams24') })).toBeChecked();
  });
});
