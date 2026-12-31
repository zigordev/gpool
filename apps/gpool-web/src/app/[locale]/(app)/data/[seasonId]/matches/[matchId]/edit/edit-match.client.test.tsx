import { NextIntlClientProvider } from 'next-intl';
import { type ReactNode, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup, render } from '../../../../../../../../../test/render.tsx';
import {
  euro,
  finalDetail,
  matchday,
  openerDetail,
  portugal,
  semiFinalDetail,
  spain,
} from '../../../../../../../../../test/seasons.ts';
import { textsIn } from '../../../../../../../../../test/texts.ts';
import { matchPath, roundPath } from '../../../../../../../../lib/seasons.ts';
import { EditMatch, RemoveMatch } from './edit-match.client.tsx';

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
const teams = [
  { id: portugal.id, name: 'Portugal' },
  { id: spain.id, name: 'Spain' },
];
const home = page.getByRole('combobox', { name: t('matchForm.homeTeam') });
const away = page.getByRole('combobox', { name: t('matchForm.awayTeam') });
const kickOff = page.getByLabelText(t('matchForm.kickOff'));
const number = page.getByRole('textbox', { name: t('matchForm.number') });
const homeOrigin = page.getByRole('textbox', { name: t('matchForm.homeOrigin') });
const awayOrigin = page.getByRole('textbox', { name: t('matchForm.awayOrigin') });
const save = page.getByRole('button', { name: t('matchForm.save') });
const opener = <EditMatch seasonId={euro.id} match={openerDetail} teams={teams} />;
const semiFinal = <EditMatch seasonId={euro.id} match={semiFinalDetail} teams={teams} />;

function In({ zone, children }: { readonly zone: string; readonly children: ReactNode }) {
  return (
    <NextIntlClientProvider locale="en" timeZone={zone}>
      {children}
    </NextIntlClientProvider>
  );
}

async function choose(field: typeof home, option: string) {
  await userEvent.click(field);
  await userEvent.click(page.getByRole('option', { name: option }));
}

describe('editing a match', () => {
  it('shows and sends the kick-off in the time zone of the page, and goes back to the match', async () => {
    api.update.mockResolvedValue(openerDetail);
    await render(<In zone="Europe/Madrid">{opener}</In>);
    await expect.element(kickOff).toHaveValue('2026-06-12T21:00');
    await expect
      .element(kickOff)
      .toHaveAccessibleDescription(t('matchForm.kickOffHint', { zone: 'Central European Time' }));
    await expect.element(kickOff).toHaveAttribute('max', '9999-12-31T23:59');

    await userEvent.fill(kickOff, '2026-06-13T15:30');
    await userEvent.click(save);

    await vi.waitFor(() =>
      expect(router.push).toHaveBeenCalledWith(matchPath(euro.id, openerDetail.id))
    );
    expect(api.update).toHaveBeenCalledExactlyOnceWith({
      params: { path: { matchId: openerDetail.id } },
      body: {
        kickOff: '2026-06-13T13:30:00.000Z',
        homeTeamId: spain.id,
        awayTeamId: portugal.id,
      },
    });
    expect(router.refresh).toHaveBeenCalled();
  });

  it('shows the kick-off again when the page learns the time zone of the browser', async () => {
    function Page() {
      const [zone, setZone] = useState('UTC');
      return (
        <In zone={zone}>
          <button type="button" onClick={() => setZone('America/Bogota')}>
            Learn
          </button>
          {opener}
        </In>
      );
    }
    await render(<Page />);
    await expect.element(kickOff).toHaveValue('2026-06-12T19:00');

    await userEvent.click(page.getByRole('button', { name: 'Learn' }));

    await expect.element(kickOff).toHaveValue('2026-06-12T14:00');
  });

  it('leaves the kick-off out when it did not change, so that no clock change moves it', async () => {
    const oneOfTwo = '2026-10-25T01:30:00.000Z';
    api.update.mockResolvedValue(openerDetail);
    await render(
      <In zone="Europe/Madrid">
        <EditMatch
          seasonId={euro.id}
          match={{ ...semiFinalDetail, kickOff: oneOfTwo }}
          teams={teams}
        />
      </In>
    );
    await expect.element(kickOff).toHaveValue('2026-10-25T02:30');

    await choose(away, 'Portugal');
    await userEvent.click(save);

    await vi.waitFor(() =>
      expect(api.update).toHaveBeenCalledExactlyOnceWith({
        params: { path: { matchId: semiFinalDetail.id } },
        body: {
          homeTeamId: spain.id,
          awayTeamId: portugal.id,
          number: 29,
          homeOrigin: 'W25',
          awayOrigin: 'W27',
        },
      })
    );
  });

  it('gives a knockout match its teams once they are known, and takes them back', async () => {
    api.update.mockResolvedValue(semiFinalDetail);
    await render(semiFinal);
    await expect.element(home).toHaveTextContent('Spain');
    await expect.element(away).toHaveTextContent(t('matchForm.open'));

    await choose(away, 'Portugal');
    await userEvent.click(save);
    await vi.waitFor(() =>
      expect(api.update.mock.lastCall?.[0].body).toMatchObject({
        homeTeamId: spain.id,
        awayTeamId: portugal.id,
      })
    );

    await choose(home, t('matchForm.open'));
    await choose(away, t('matchForm.open'));
    await userEvent.click(save);
    await vi.waitFor(() =>
      expect(api.update.mock.lastCall?.[0].body).toMatchObject({
        homeTeamId: null,
        awayTeamId: null,
      })
    );
  });

  it('keeps the place of a knockout match in the bracket, however it is typed', async () => {
    api.update.mockResolvedValue(semiFinalDetail);
    await render(semiFinal);
    await expect.element(number).toHaveValue('29');
    await expect.element(homeOrigin).toHaveValue('W25');

    await userEvent.clear(number);
    await userEvent.fill(homeOrigin, '1a');
    await userEvent.fill(awayOrigin, '3 d/e/f');
    await userEvent.click(save);

    await vi.waitFor(() =>
      expect(api.update.mock.lastCall?.[0].body).toMatchObject({
        number: null,
        homeOrigin: '1A',
        awayOrigin: '3DEF',
      })
    );
  });

  it('says how a place is written when nobody can read it', async () => {
    await render(semiFinal);

    await userEvent.fill(number, '1000');
    await userEvent.fill(homeOrigin, 'the winner');
    await userEvent.fill(awayOrigin, 'A3');
    await userEvent.click(save);

    await expect.element(number).toHaveAccessibleDescription(t('fields.matchNumber'));
    await expect.element(homeOrigin).toHaveAccessibleDescription(t('fields.origin'));
    await expect.element(awayOrigin).toHaveAccessibleDescription(t('fields.origin'));
    expect(api.update).not.toHaveBeenCalled();
  });

  it('changes only the place in the bracket of a match that has its result', async () => {
    api.update.mockResolvedValue(finalDetail);
    await render(<EditMatch seasonId={euro.id} match={finalDetail} teams={teams} />);
    await expect.element(number).toBeVisible();
    for (const field of [home, away, kickOff]) {
      await expect.element(field).not.toBeInTheDocument();
    }

    await userEvent.fill(number, '31');
    await userEvent.fill(homeOrigin, 'w29');
    await userEvent.fill(awayOrigin, 'W30');
    await userEvent.click(save);

    await vi.waitFor(() =>
      expect(api.update).toHaveBeenCalledExactlyOnceWith({
        params: { path: { matchId: finalDetail.id } },
        body: { number: 31, homeOrigin: 'W29', awayOrigin: 'W30' },
      })
    );
  });

  it('leaves the bracket out of a match of a group', async () => {
    await render(opener);

    await expect.element(kickOff).toBeVisible();
    await expect.element(number).not.toBeInTheDocument();
    await expect.element(homeOrigin).not.toBeInTheDocument();
  });

  it('warns that other teams delete the picks, and not when the two only swap sides', async () => {
    const [italy, malta] = [
      { id: 'italy', name: 'Italy' },
      { id: 'malta', name: 'Malta' },
    ] as const;
    const picked = { ...openerDetail, pickCount: 12 };
    await render(<EditMatch seasonId={euro.id} match={picked} teams={[...teams, italy, malta]} />);
    const warning = page.getByText(t('matchForm.picksGo', { count: 12 }));
    await expect.element(home).toHaveTextContent('Spain');
    await expect.element(warning).not.toBeInTheDocument();

    await choose(away, 'Italy');
    await expect.element(warning).toBeVisible();
    await choose(home, 'Malta');
    await expect.element(warning).toBeVisible();

    await choose(home, 'Portugal');
    await choose(away, 'Spain');
    await expect.element(warning).not.toBeInTheDocument();
  });

  it('warns of nothing while nobody has picked', async () => {
    await render(
      <EditMatch
        seasonId={euro.id}
        match={openerDetail}
        teams={[...teams, { id: 'italy', name: 'Italy' }]}
      />
    );

    await choose(away, 'Italy');

    await expect.element(away).toHaveTextContent('Italy');
    await expect
      .element(page.getByText(t('matchForm.picksGo', { count: 0 })))
      .not.toBeInTheDocument();
  });

  it('asks for two different teams, and for a group match for both', async () => {
    await render(opener);
    await userEvent.click(home);
    await expect
      .element(page.getByRole('option', { name: t('matchForm.open') }))
      .not.toBeInTheDocument();
    await userEvent.click(page.getByRole('option', { name: 'Portugal' }));

    await userEvent.click(save);

    await expect.element(page.getByRole('alert')).toHaveTextContent(t('matchForm.sameTeam'));
    expect(api.update).not.toHaveBeenCalled();
  });

  it('asks for a kick-off', async () => {
    await render(opener);

    await userEvent.fill(kickOff, '');
    await userEvent.click(save);

    await expect.element(page.getByText(t('fields.required'))).toBeVisible();
    expect(api.update).not.toHaveBeenCalled();
  });

  it.each([
    ['match.has_result', 'hasResult'],
    ['match.team_missing', 'teamMissing'],
    ['match.groups_differ', 'groupsDiffer'],
    ['match.teams_met', 'teamsMet'],
    ['match.team_busy', 'teamBusy'],
    ['match.not_found', 'failed'],
  ] as const)('says in words why it was not saved: %s', async (code, text) => {
    api.update.mockRejectedValueOnce({ status: 409, code });
    await render(opener);

    await userEvent.click(save);

    await expect.element(page.getByRole('alert')).toHaveTextContent(t(`matchForm.${text}`));
    expect(router.push).not.toHaveBeenCalled();
  });
});

describe('removing a match', () => {
  const match = 'Spain – Portugal';

  function removeWith(pickCount: number) {
    return (
      <RemoveMatch
        seasonId={euro.id}
        roundId={matchday.id}
        matchId={openerDetail.id}
        title={match}
        pickCount={pickCount}
      />
    );
  }

  it.each([0, 1, 12])('names it with its %i picks', async (count) => {
    await render(removeWith(count));

    await userEvent.click(page.getByRole('button', { name: t('matchForm.remove') }));

    const question = t('matchForm.removeQuestion', { match, count });
    await expect.element(page.getByText(question, { exact: true })).toBeVisible();
  });

  it('removes it and goes back to its round', async () => {
    api.remove.mockResolvedValue(undefined);
    await render(removeWith(0));

    await userEvent.click(page.getByRole('button', { name: t('matchForm.remove') }));
    await userEvent.click(page.getByRole('button', { name: t('matchForm.removeForGood') }));

    await vi.waitFor(() =>
      expect(router.push).toHaveBeenCalledWith(roundPath(euro.id, matchday.id))
    );
    expect(api.remove).toHaveBeenCalledWith({ params: { path: { matchId: openerDetail.id } } });
    expect(router.refresh).toHaveBeenCalled();
  });

  it.each([
    [{ status: 409, code: 'match.has_result' }, 'matchForm.hasResult'],
    [new Error('offline'), 'matchForm.removeFailed'],
  ] as const)('says why the match stays: %o', async (error, text) => {
    api.remove.mockRejectedValueOnce(error);
    await render(removeWith(0));

    await userEvent.click(page.getByRole('button', { name: t('matchForm.remove') }));
    await userEvent.click(page.getByRole('button', { name: t('matchForm.removeForGood') }));

    await expect.element(page.getByText(t(text))).toBeVisible();
    expect(router.push).not.toHaveBeenCalled();
  });
});
