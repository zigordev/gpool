import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '../../../../test/render.tsx';
import { OwnTimeZone } from './own-time-zone.client.tsx';

const action = vi.hoisted(() => ({ setTimeZone: vi.fn(async () => {}) }));

vi.mock('./time-zone.ts', () => action);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

function livesIn(timeZone: string): void {
  const options = new Intl.DateTimeFormat('en').resolvedOptions();
  vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({
    ...options,
    timeZone,
  });
}

describe('the time zone of the browser', () => {
  it('goes to the server when the page shows another one', async () => {
    livesIn('America/Bogota');

    const container = await render(<OwnTimeZone />);

    expect(container.innerHTML).toBe('');
    expect(action.setTimeZone).toHaveBeenCalledExactlyOnceWith('America/Bogota');
  });

  it('stays where it is when the page shows it already', async () => {
    livesIn('UTC');

    await render(<OwnTimeZone />);

    expect(action.setTimeZone).not.toHaveBeenCalled();
  });
});
