import { sql } from 'drizzle-orm';
import { expect, vi } from 'vitest';
import type { App } from '../src/app.ts';

export async function untilCounted({ db }: Pick<App, 'db'>): Promise<void> {
  await vi.waitFor(
    async () => {
      const { rows } = await db.execute(
        sql`SELECT count(*)::int AS waiting FROM pgboss.job WHERE state < 'completed'`
      );
      expect(rows[0]?.waiting).toBe(0);
    },
    { timeout: 20_000, interval: 50 }
  );
}
