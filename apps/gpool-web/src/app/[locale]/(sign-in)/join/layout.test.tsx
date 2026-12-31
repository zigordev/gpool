import { afterEach, describe, expect, it, vi } from 'vitest';
import { markupOf } from '../../../../../test/markup.tsx';
import { useDrawnAt } from '../../(app)/drawn-at.client.tsx';
import InvitedLayout from './layout.tsx';

afterEach(() => vi.useRealTimers());

function Drawn() {
  return <time>{useDrawnAt()}</time>;
}

describe('the page of an invite link', () => {
  it('knows when it was drawn, so that its stream can ask what changed since', () => {
    vi.useFakeTimers({ now: 1_000, toFake: ['Date'] });

    const html = markupOf(
      <InvitedLayout>
        <Drawn />
      </InvitedLayout>
    );

    expect(html).toContain('<time>1000</time>');
  });
});
