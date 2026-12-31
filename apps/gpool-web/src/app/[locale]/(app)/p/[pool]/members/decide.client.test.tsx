import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { office } from '../../../../../../../test/pools.ts';
import { cleanup, render } from '../../../../../../../test/render.tsx';
import { textsIn } from '../../../../../../../test/texts.ts';
import { Decide } from './decide.client.tsx';

const api = vi.hoisted(() => ({ post: vi.fn(), delete: vi.fn() }));
const router = vi.hoisted(() => ({ refresh: vi.fn() }));

vi.mock('../../../../../../lib/browser-api.ts', () => ({
  browserApi: {
    useMutation: (method: keyof typeof api) => ({ mutateAsync: api[method] }),
  },
}));
vi.mock('../../../../../../i18n/navigation.ts', () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const t = textsIn('en');
const gil = { id: '01938c2e-0000-7000-8000-000000000070', name: 'Gil Navarro' };
const letIn = page.getByRole('button', { name: t('members.letIn') });
const decline = page.getByRole('button', { name: t('members.decline') });
const list = page.getByRole('region', { name: 'The members' });

async function show(): Promise<void> {
  await render(
    <>
      <Decide poolId={office.id} request={gil} focusAfterwards="list" />
      <section id="list" tabIndex={-1} aria-label="The members" />
    </>
  );
}

describe('deciding about somebody who asks to join', () => {
  it('lets them in, says so, and moves on to the members', async () => {
    api.post.mockResolvedValue({});
    await show();

    await userEvent.click(letIn);

    await expect.element(page.getByText(t('members.isIn', { name: gil.name }))).toBeVisible();
    expect(api.post).toHaveBeenCalledWith({
      params: { path: { poolId: office.id } },
      body: { requestId: gil.id },
    });
    await expect.element(list).toHaveFocus();
    expect(router.refresh).toHaveBeenCalledOnce();
    expect(api.delete).not.toHaveBeenCalled();
  });

  it('declines, and is busy until the API has answered', async () => {
    const answer = Promise.withResolvers<void>();
    api.delete.mockReturnValue(answer.promise);
    await show();

    await userEvent.click(decline);

    await expect.element(decline).toHaveAttribute('aria-busy', 'true');
    await expect.element(letIn).toBeDisabled();
    expect(api.delete).toHaveBeenCalledWith({
      params: { path: { poolId: office.id, requestId: gil.id } },
    });
    answer.resolve();
    await expect.element(page.getByText(t('members.isDeclined', { name: gil.name }))).toBeVisible();
    expect(router.refresh).toHaveBeenCalledOnce();
  });

  it('says that another admin was faster', async () => {
    api.post.mockRejectedValue({ code: 'pool_request.not_found' });
    await show();

    await userEvent.click(letIn);

    await expect.element(page.getByText(t('members.decidedAlready'))).toBeVisible();
    await expect.element(list).toHaveFocus();
    expect(router.refresh).toHaveBeenCalledOnce();
  });

  it('says so when nothing was changed, and can be tried again', async () => {
    api.delete.mockRejectedValue(new Error('offline'));
    await show();

    await userEvent.click(decline);

    await expect.element(page.getByText(t('members.failed'))).toBeVisible();
    await expect.element(decline).toBeEnabled();
    expect(router.refresh).not.toHaveBeenCalled();
  });
});
