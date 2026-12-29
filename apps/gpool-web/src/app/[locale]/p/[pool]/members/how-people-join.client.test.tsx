import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { office } from '../../../../../../test/pools.ts';
import { cleanup, render } from '../../../../../../test/render.tsx';
import { textsIn } from '../../../../../../test/texts.ts';
import { HowPeopleJoin } from './how-people-join.client.tsx';

const api = vi.hoisted(() => ({ patch: vi.fn(), post: vi.fn() }));
const router = vi.hoisted(() => ({ refresh: vi.fn() }));

vi.mock('../../../../../lib/browser-api.ts', () => ({
  browserApi: {
    useMutation: (method: keyof typeof api) => ({ mutateAsync: api[method] }),
  },
}));
vi.mock('../../../../../i18n/navigation.ts', () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const t = textsIn('en');
const params = { path: { poolId: office.id } };
const ways = page.getByRole('group', { name: t('members.how') });
const atOnce = ways.getByRole('button', { name: t('members.atOnce') });
const afterApproval = ways.getByRole('button', { name: t('members.afterApproval') });
const newLink = page.getByRole('button', { name: t('members.newLink') });
const confirm = page.getByRole('button', { name: t('members.newLinkConfirm') });

describe('how people join', () => {
  it('changes with one click, which shows before the API has answered', async () => {
    const answer = Promise.withResolvers<void>();
    api.patch.mockReturnValue(answer.promise);
    await render(<HowPeopleJoin poolId={office.id} joining="after_approval" />);
    await expect.element(afterApproval).toHaveAttribute('aria-pressed', 'true');

    await userEvent.click(afterApproval);
    expect(api.patch).not.toHaveBeenCalled();
    await userEvent.click(atOnce);

    await expect.element(atOnce).toHaveAttribute('aria-pressed', 'true');
    expect(api.patch).toHaveBeenCalledWith({ params, body: { joining: 'at_once' } });
    expect(router.refresh).not.toHaveBeenCalled();
    answer.resolve();
    await vi.waitFor(() => expect(router.refresh).toHaveBeenCalledOnce());
  });

  it('goes back to what it was when that failed, and says so', async () => {
    api.patch.mockRejectedValue(new Error('offline'));
    await render(<HowPeopleJoin poolId={office.id} joining="at_once" />);

    await userEvent.click(afterApproval);

    await expect.element(page.getByText(t('members.failed'))).toBeVisible();
    await expect.element(atOnce).toHaveAttribute('aria-pressed', 'true');
    await expect.element(afterApproval).toHaveAttribute('aria-pressed', 'false');
    expect(router.refresh).not.toHaveBeenCalled();
  });
});

describe('a new invite link', () => {
  it('is made only after a yes, and the page shows it', async () => {
    api.post.mockResolvedValue({ code: 'W8DRT2XN' });
    await render(<HowPeopleJoin poolId={office.id} joining="at_once" />);

    await userEvent.click(newLink);
    await expect
      .element(page.getByRole('alert').getByText(t('members.newLinkQuestion')))
      .toBeVisible();
    expect(api.post).not.toHaveBeenCalled();
    await userEvent.click(confirm);

    await expect.element(page.getByText(t('members.newLinkReady'))).toBeVisible();
    await expect.element(newLink).toHaveFocus();
    expect(api.post).toHaveBeenCalledWith({ params });
    expect(router.refresh).toHaveBeenCalledOnce();
  });

  it('says so when it was not made, and the question stays', async () => {
    api.post.mockRejectedValue(new Error('offline'));
    await render(<HowPeopleJoin poolId={office.id} joining="at_once" />);

    await userEvent.click(newLink);
    await userEvent.click(confirm);

    await expect.element(page.getByRole('alert').getByText(t('members.failed'))).toBeVisible();
    await expect.element(confirm).toBeEnabled();
    expect(router.refresh).not.toHaveBeenCalled();
  });
});
