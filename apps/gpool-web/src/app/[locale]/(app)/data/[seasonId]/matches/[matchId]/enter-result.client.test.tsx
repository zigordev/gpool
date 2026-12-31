import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup, render } from '../../../../../../../../test/render.tsx';
import {
  euro,
  final,
  finals,
  matchday,
  opener,
  pedri,
  squadOfPortugal,
  squadOfSpain,
} from '../../../../../../../../test/seasons.ts';
import { textsIn } from '../../../../../../../../test/texts.ts';
import { type Result, roundPath } from '../../../../../../../lib/seasons.ts';
import { EnterResult, type EnterResultProps, RemoveResult } from './enter-result.client.tsx';

const api = vi.hoisted(() => ({ put: vi.fn(), remove: vi.fn() }));
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));

vi.mock('../../../../../../../lib/browser-api.ts', () => ({
  browserApi: {
    useMutation: (method: string) => ({
      mutateAsync: method === 'delete' ? api.remove : api.put,
    }),
  },
}));
vi.mock('../../../../../../../i18n/navigation.ts', () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const t = textsIn('en');
const spain = { name: 'Spain', players: squadOfSpain.players };
const portugal = { name: 'Portugal', players: squadOfPortugal.players };
const save = page.getByRole('button', { name: t('result.save') });
const ending = page.getByRole('combobox', { name: t('result.ended') });
const best = page.getByRole('combobox', { name: t('result.best') });
const noMore = { afterExtraTime: null, shootOut: null, bestPlayerId: null };

function ofTheOpener(more: Partial<EnterResultProps> = {}) {
  return (
    <EnterResult
      seasonId={euro.id}
      roundId={matchday.id}
      matchId={opener.id}
      stage="table"
      result={null}
      home={spain}
      away={portugal}
      {...more}
    />
  );
}

function ofTheFinal(result: Result | null) {
  return (
    <EnterResult
      seasonId={euro.id}
      roundId={finals.id}
      matchId={final.id}
      stage="knockout"
      result={result}
      home={portugal}
      away={spain}
    />
  );
}

const goalsAfter = (title: string) => page.getByRole('group', { name: title });

async function press(
  name: string,
  times: number,
  where: typeof page | ReturnType<typeof goalsAfter> = page
) {
  for (let at = 0; at < times; at += 1) {
    await userEvent.click(where.getByRole('button', { name, exact: true }));
  }
}

async function choose(field: typeof ending, option: string) {
  await userEvent.click(field);
  await userEvent.click(page.getByRole('option', { name: option }));
}

describe('entering the result of a match', () => {
  it('asks for the goals of a group match and nothing more, and goes back to its round', async () => {
    api.put.mockResolvedValue({});
    await render(ofTheOpener());
    await expect.element(ending).not.toBeInTheDocument();
    await userEvent.click(save);
    await expect.element(page.getByRole('alert')).toHaveTextContent(t('result.goalsMissing'));
    expect(api.put).not.toHaveBeenCalled();

    await press(t('result.moreGoals', { team: 'Spain' }), 3);
    await press(t('result.fewerGoals', { team: 'Portugal' }), 1);
    await userEvent.click(save);

    await vi.waitFor(() =>
      expect(router.push).toHaveBeenCalledWith(roundPath(euro.id, matchday.id))
    );
    expect(api.put).toHaveBeenCalledExactlyOnceWith({
      params: { path: { matchId: opener.id } },
      body: { afterNinetyMinutes: { home: 2, away: 0 }, ...noMore },
    });
    expect(router.refresh).toHaveBeenCalled();
    await expect.element(page.getByRole('alert')).not.toBeInTheDocument();
  });

  it('asks how a knockout match ended, and starts extra time from the goals before', async () => {
    api.put.mockResolvedValue({});
    await render(ofTheFinal(null));
    await press(t('result.moreGoals', { team: 'Portugal' }), 2);
    await press(t('result.moreGoals', { team: 'Spain' }), 2);
    await userEvent.click(save);
    await expect.element(page.getByRole('alert')).toHaveTextContent(t('result.winnerMissing'));

    await choose(ending, t('result.afterExtra'));
    const extraTime = goalsAfter(t('result.afterExtra'));
    await expect.element(extraTime).toHaveAccessibleDescription(t('result.afterExtraHint'));
    const goals = extraTime.getByRole('textbox', { name: t('result.goals', { team: 'Spain' }) });
    await expect.element(goals).toHaveValue('1');
    await press(t('result.moreGoals', { team: 'Spain' }), 1, extraTime);
    await choose(best, `${pedri.name} · Spain`);
    await userEvent.click(save);

    await vi.waitFor(() =>
      expect(api.put).toHaveBeenCalledExactlyOnceWith({
        params: { path: { matchId: final.id } },
        body: {
          afterNinetyMinutes: { home: 1, away: 1 },
          afterExtraTime: { home: 1, away: 2 },
          shootOut: null,
          bestPlayerId: pedri.id,
        },
      })
    );
  });

  it('counts the penalties apart, with or without extra time before them', async () => {
    api.put.mockResolvedValue({});
    await render(ofTheFinal(null));
    await press(t('result.moreGoals', { team: 'Portugal' }), 1);
    await press(t('result.moreGoals', { team: 'Spain' }), 1);

    await choose(ending, t('result.onPenalties'));
    await expect
      .element(goalsAfter(t('result.afterExtra')))
      .toHaveAccessibleDescription(t('result.beforeKicksHint'));
    await press(t('result.moreKicks', { team: 'Portugal' }), 4);
    await press(t('result.moreKicks', { team: 'Spain' }), 6);
    await press(t('result.fewerKicks', { team: 'Spain' }), 1);
    await userEvent.click(save);

    await vi.waitFor(() =>
      expect(api.put).toHaveBeenCalledExactlyOnceWith({
        params: { path: { matchId: final.id } },
        body: {
          afterNinetyMinutes: { home: 0, away: 0 },
          afterExtraTime: null,
          shootOut: { home: 3, away: 4 },
          bestPlayerId: null,
        },
      })
    );
  });

  it('shows the result that is there, and sends it again as it is', async () => {
    api.put.mockResolvedValue({});
    await render(ofTheFinal(final.result));
    await expect.element(ending).toHaveTextContent(t('result.onPenalties'));
    await expect.element(best).toHaveTextContent(`${pedri.name} · Spain`);
    const kicks = page.getByRole('textbox', { name: t('result.kicks', { team: 'Spain' }) });
    await expect.element(kicks).toHaveValue('4');

    await userEvent.click(save);

    await vi.waitFor(() =>
      expect(api.put).toHaveBeenCalledExactlyOnceWith({
        params: { path: { matchId: final.id } },
        body: final.result,
      })
    );
  });

  const draw = { home: 1, away: 1 };
  it.each([
    ['winnerMissing', { afterExtraTime: draw, shootOut: null }],
    ['goalsLost', { afterExtraTime: { home: 0, away: 1 }, shootOut: null }],
    ['noShootOut', { afterExtraTime: { home: 2, away: 1 }, shootOut: { home: 4, away: 3 } }],
    ['shootOutLevel', { afterExtraTime: null, shootOut: { home: 3, away: 3 } }],
    [
      'noExtraTime',
      { afterNinetyMinutes: { home: 1, away: 0 }, afterExtraTime: draw, shootOut: null },
    ],
  ] as const)('says in words what does not fit: %s', async (text, played) => {
    await render(ofTheFinal({ afterNinetyMinutes: draw, bestPlayerId: null, ...played }));

    await userEvent.click(save);

    await expect.element(page.getByRole('alert')).toHaveTextContent(t(`result.${text}`));
    expect(api.put).not.toHaveBeenCalled();
  });

  it('says so when it was not saved, and can be tried again', async () => {
    api.put.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({});
    await render(ofTheFinal(final.result));

    await userEvent.click(save);
    await expect.element(page.getByRole('alert')).toHaveTextContent(t('result.failed'));
    expect(router.push).not.toHaveBeenCalled();
    await userEvent.click(save);

    await vi.waitFor(() => expect(router.push).toHaveBeenCalledWith(roundPath(euro.id, finals.id)));
  });

  it('asks for the players first when neither team has one', async () => {
    const without = (name: string) => ({ name, players: [] });
    await render(ofTheOpener({ home: without('Spain'), away: without('Portugal') }));

    await expect.element(page.getByText(t('result.noPlayers'))).toBeVisible();
    await expect.element(best).not.toBeInTheDocument();
  });
});

describe('removing a result', () => {
  it('names the match, removes its result and goes back to the round', async () => {
    api.remove.mockResolvedValue(undefined);
    await render(
      <RemoveResult
        seasonId={euro.id}
        roundId={finals.id}
        matchId={final.id}
        title="Portugal – Spain"
      />
    );

    await userEvent.click(page.getByRole('button', { name: t('result.remove') }));
    await expect
      .element(page.getByText(t('result.removeQuestion', { match: 'Portugal – Spain' })))
      .toBeVisible();
    await userEvent.click(page.getByRole('button', { name: t('result.removeForGood') }));

    await vi.waitFor(() => expect(router.push).toHaveBeenCalledWith(roundPath(euro.id, finals.id)));
    expect(api.remove).toHaveBeenCalledWith({ params: { path: { matchId: final.id } } });
    expect(router.refresh).toHaveBeenCalled();
  });
});
