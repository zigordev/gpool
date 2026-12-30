import type { Page } from 'playwright';

export async function listening(page: Page, open: () => Promise<unknown>): Promise<void> {
  const live = page.waitForResponse((answer) => answer.url().endsWith('/api/v1/live'));
  await open();
  await live;
}
