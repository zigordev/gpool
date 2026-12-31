import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { firstMembers, office } from '../../../../../../../../test/pools.ts';
import { cleanup, render } from '../../../../../../../../test/render.tsx';
import { textsIn } from '../../../../../../../../test/texts.ts';
import type { Pool, PoolMember } from '../../../../../../../lib/pools.ts';
import { ManageMember, StopBeingAdmin } from './manage-member.client.tsx';

const api = vi.hoisted(() => ({ patch: vi.fn(), delete: vi.fn() }));
const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));

vi.mock('../../../../../../../lib/browser-api.ts', () => ({
  browserApi: {
    useMutation: (method: keyof typeof api) => ({ mutateAsync: api[method] }),
  },
}));
vi.mock('../../../../../../../i18n/navigation.ts', () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const t = textsIn('en');
const ben = firstMembers[1] as PoolMember;
const { name } = ben;
const params = { path: { poolId: office.id, memberId: ben.id } };
const membersPath = '/p/k7qp4dxm/members';
const roles = page.getByRole('group', { name: t('member.role') });
const member = roles.getByRole('button', { name: t('member.member') });
const admin = roles.getByRole('button', { name: t('pools.admin') });
const remove = page.getByRole('button', { name: t('member.remove') });
const confirm = page.getByRole('button', { name: t('member.removeConfirm'), exact: true });
const alert = page.getByRole('alert');

async function show(joining: Pool['joining'] = 'after_approval'): Promise<void> {
  await render(<ManageMember pool={{ ...office, joining }} member={ben} />);
}

describe('the role of a member', () => {
  it('changes with one click', async () => {
    api.patch.mockResolvedValue({});
    await show();
    await expect.element(member).toHaveAttribute('aria-pressed', 'true');

    await userEvent.click(admin);

    expect(api.patch).toHaveBeenCalledWith({ params, body: { role: 'admin' } });
    await vi.waitFor(() => expect(router.refresh).toHaveBeenCalledOnce());
  });

  it.each([
    [{ code: 'pool.too_many_admins' }, t('member.tooManyAdmins')],
    [{ code: 'pool_member.not_found' }, t('member.gone', { name })],
    [new Error('offline'), t('members.failed')],
  ])('stays when the API answers %o, and says why', async (problem, reason) => {
    api.patch.mockRejectedValue(problem);
    await show();

    await userEvent.click(admin);

    await expect.element(page.getByText(reason)).toBeVisible();
    await expect.element(member).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('removing a member', () => {
  it('asks first, then says that they are out and goes back to the members', async () => {
    api.delete.mockResolvedValue(undefined);
    await show();

    await userEvent.click(remove);
    await expect.element(alert.getByText(t('member.removeQuestion', { name }))).toBeVisible();
    expect(api.delete).not.toHaveBeenCalled();
    await userEvent.click(confirm);

    await expect.element(page.getByText(t('member.gone', { name }))).toBeVisible();
    expect(api.delete).toHaveBeenCalledWith({ params });
    expect(router.replace.mock.calls).toEqual([[membersPath]]);
    expect(router.refresh).toHaveBeenCalledOnce();
  });

  it('warns that the invite link still lets them in where it does', async () => {
    await show('at_once');

    await userEvent.click(remove);

    const question = t('member.removeQuestionAtOnce', { name });
    await expect.element(alert.getByText(question)).toBeVisible();
  });

  it('is done when they have left already', async () => {
    api.delete.mockRejectedValue({ code: 'pool_member.not_found' });
    await show();

    await userEvent.click(remove);
    await userEvent.click(confirm);

    await expect.element(page.getByText(t('member.gone', { name }))).toBeVisible();
    expect(router.replace).toHaveBeenCalledWith(membersPath);
  });

  it('says so when it failed, and the question stays', async () => {
    api.delete.mockRejectedValue(new Error('offline'));
    await show();

    await userEvent.click(remove);
    await userEvent.click(confirm);

    await expect.element(alert.getByText(t('members.failed'))).toBeVisible();
    await expect.element(confirm).toBeEnabled();
    expect(router.replace).not.toHaveBeenCalled();
  });
});

describe('giving up being an admin', () => {
  const stop = page.getByRole('button', { name: t('member.stop') });
  const sure = page.getByRole('button', { name: t('member.stopConfirm'), exact: true });

  it('asks first, then says so and goes back to the members', async () => {
    api.patch.mockResolvedValue({});
    await render(<StopBeingAdmin pool={office} />);

    await userEvent.click(stop);
    const question = t('member.stopQuestion', { pool: office.name });
    await expect.element(alert.getByText(question)).toBeVisible();
    expect(api.patch).not.toHaveBeenCalled();
    await userEvent.click(sure);

    await expect.element(page.getByText(t('member.stopped'))).toBeVisible();
    expect(api.patch).toHaveBeenCalledWith({
      params: { path: { poolId: office.id, memberId: office.memberId } },
      body: { role: 'member' },
    });
    expect(router.replace.mock.calls).toEqual([[membersPath]]);
    expect(router.refresh).toHaveBeenCalledOnce();
  });

  it('is done when the role was gone already', async () => {
    api.patch.mockRejectedValue({ code: 'auth.forbidden' });
    await render(<StopBeingAdmin pool={office} />);

    await userEvent.click(stop);
    await userEvent.click(sure);

    await expect.element(page.getByText(t('member.stopped'))).toBeVisible();
    expect(router.replace.mock.calls).toEqual([[membersPath]]);
  });

  it.each([
    [{ code: 'pool.last_admin' }, 'member.onlyAdmin'],
    [new Error('offline'), 'members.failed'],
  ] as const)('stays an admin when the API answers %o, and says why', async (problem, reason) => {
    api.patch.mockRejectedValue(problem);
    await render(<StopBeingAdmin pool={office} />);

    await userEvent.click(stop);
    await userEvent.click(sure);

    await expect.element(alert.getByText(t(reason))).toBeVisible();
    expect(router.replace).not.toHaveBeenCalled();
  });
});
