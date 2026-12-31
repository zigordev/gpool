import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup, render } from '../../../../../../../../test/render.tsx';
import { euro, matchesReading } from '../../../../../../../../test/seasons.ts';
import { textsIn } from '../../../../../../../../test/texts.ts';
import { livesIn } from '../../../../../../../../test/time-zone.ts';
import type { MatchesReading, MatchProblem } from '../../../../../../../lib/seasons.ts';
import { AddMatches } from './add-matches.client.tsx';

const api = vi.hoisted(() => ({ read: vi.fn(), save: vi.fn() }));
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));

vi.mock('../../../../../../../lib/browser-api.ts', () => ({
  browserApi: {
    useMutation: (_method: string, path: string) => ({
      mutateAsync: path.endsWith('/read-matches') ? api.read : api.save,
    }),
  },
}));
vi.mock('../../../../../../../i18n/navigation.ts', () => ({ useRouter: () => router, Link: 'a' }));

beforeEach(() => {
  livesIn('UTC');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

const t = textsIn('en');
const params = { path: { seasonId: euro.id } };
const [first, second] = matchesReading.matches;
const rounds = [
  { id: first?.roundId ?? '', name: 'Matchday 1' },
  { id: 'empty', name: 'Matchday 2' },
  { id: second?.roundId ?? '', name: 'Semi-finals' },
];
const form = <AddMatches seasonId={euro.id} teams={euro.teams} rounds={rounds} />;
const zone = page.getByRole('combobox', { name: t('matchList.timeZone') });
const sentence = (text: string) => page.getByText(text, { exact: false });
const saveTwo = page.getByRole('button', { name: t('matchList.save', { count: 2 }) });

async function checkThe(reading: MatchesReading, text = '10 June'): Promise<void> {
  api.read.mockResolvedValueOnce(reading);
  await userEvent.fill(page.getByRole('textbox', { name: t('matchList.label') }), text);
  await userEvent.click(page.getByRole('button', { name: t('pasteList.check') }));
}

function textsOf(role: 'heading' | 'listitem'): (string | null)[] {
  const options = role === 'heading' ? { level: 3 } : {};
  return page
    .getByRole(role, options)
    .elements()
    .map((element) => element.textContent);
}

describe('adding matches from a list', () => {
  it('shows what the API understood, by round, and saves it on the next click', async () => {
    api.save.mockResolvedValue({ created: 1, updated: 1 });
    await render(form);
    await expect.element(zone).toHaveTextContent(t('matchList.ownZone', { zone: 'UTC' }));

    await checkThe(matchesReading, 'a calendar');

    await expect
      .element(page.getByRole('status'))
      .toHaveTextContent(t('matchList.ready', { count: 2 }));
    expect(textsOf('heading')).toEqual(['Matchday 1', 'Semi-finals']);
    expect(textsOf('listitem')).toEqual([
      'Portugal – SpainSat, Jun 10, 2028, 16:00',
      `Spain – Winner of match 27Match 29 · Wed, Jul 5, 2028, 19:00 · W25\u00a0–\u00a0W27${t('matchList.changed')}`,
    ]);
    await expect.element(page.getByText(t('matchList.unchanged', { count: 3 }))).toBeVisible();
    await expect.element(sentence(t('matchList.shownIn', { zone: 'UTC' }))).toBeVisible();
    await expect.element(sentence(t('matchList.readIn', { zone: 'UTC' }))).toBeVisible();
    expect(api.read).toHaveBeenCalledWith({
      params,
      body: { text: 'a calendar', timeZone: 'UTC' },
    });

    await userEvent.click(saveTwo);

    await vi.waitFor(() => expect(router.push).toHaveBeenCalledWith(`/data/${euro.id}`));
    expect(api.save).toHaveBeenCalledWith({ params, body: { matches: matchesReading.matches } });
    expect(router.refresh).toHaveBeenCalled();
  });

  it("reads the times in the browser's own zone, also while the page still shows another one", async () => {
    livesIn('America/Bogota');
    await render(form);

    await checkThe(matchesReading);

    await expect.element(saveTwo).toBeVisible();
    expect(api.read).toHaveBeenCalledExactlyOnceWith({
      params,
      body: { text: '10 June', timeZone: 'America/Bogota' },
    });
  });

  it('reads the times in the time zone of the stadium', async () => {
    await render(form);
    await checkThe(matchesReading);
    await expect.element(saveTwo).toBeVisible();

    await userEvent.click(zone);
    await userEvent.click(page.getByRole('option', { name: 'UTC−3', exact: true }));
    await expect.element(saveTwo).not.toBeInTheDocument();
    await checkThe(matchesReading);

    await expect.element(sentence(t('matchList.readIn', { zone: 'UTC−3' }))).toBeVisible();
    await expect.element(sentence(t('matchList.shownIn', { zone: 'UTC' }))).toBeVisible();
    expect(api.read).toHaveBeenLastCalledWith({
      params,
      body: { text: '10 June', timeZone: '-03:00' },
    });
  });

  it('does not speak of a time zone that no line needed', async () => {
    await render(form);

    await checkThe({ ...matchesReading, timeZoneUsed: false, unchanged: 0 });

    await expect.element(saveTwo).toBeVisible();
    await expect.element(sentence(t('matchList.readIn', { zone: 'UTC' }))).not.toBeInTheDocument();
    await expect.element(page.getByText(/stay as they are/)).not.toBeInTheDocument();
  });

  it('says when Gpool has every match of the list already', async () => {
    await render(form);

    await checkThe({ ...matchesReading, matches: [], unchanged: 36 });

    await expect
      .element(page.getByRole('status'))
      .toHaveTextContent(t('matchList.known', { count: 36 }));
  });

  it('says when the list holds no match', async () => {
    await render(form);

    await checkThe({ matches: [], unchanged: 0, timeZoneUsed: false, problems: [] });

    await expect.element(page.getByRole('alert')).toHaveTextContent(t('matchList.nothing'));
  });

  it('says in words what each line lacks', async () => {
    const texts = [
      ['team_unknown', 'teamUnknown'],
      ['date_unknown', 'dateUnknown'],
      ['date_missing', 'dateMissing'],
      ['time_missing', 'timeMissing'],
      ['round_unknown', 'roundUnknown'],
      ['round_full', 'roundFull'],
      ['groups_differ', 'groupsDiffer'],
      ['team_busy', 'teamBusy'],
      ['teams_met', 'teamsMet'],
    ] as const satisfies readonly (readonly [MatchProblem['code'], string])[];
    const text = 'Spain - Portugal';
    await render(form);

    await checkThe({
      ...matchesReading,
      problems: texts.map(([code], at) => ({ line: at + 1, text, code })),
    });

    const lines = page.getByRole('alert').getByRole('listitem');
    await expect.element(lines.first()).toBeVisible();
    expect(lines.elements().map((item) => item.textContent)).toEqual(
      texts.map(([, name], at) => t(`matchList.${name}`, { line: at + 1, text }))
    );
    await expect.element(saveTwo).not.toBeInTheDocument();
  });

  it.each([
    [{ status: 409, code: 'match.round_full' }, 'matchList.taken'],
    [{ status: 400, code: 'request.invalid' }, 'matchList.taken'],
    [new Error('offline'), 'pasteList.saveFailed'],
  ] as const)('says so when the matches were not saved: %o', async (error, text) => {
    api.save.mockRejectedValue(error);
    await render(form);
    await checkThe(matchesReading);

    await userEvent.click(saveTwo);

    await expect.element(page.getByRole('alert')).toHaveTextContent(t(text));
    expect(router.push).not.toHaveBeenCalled();
  });
});
