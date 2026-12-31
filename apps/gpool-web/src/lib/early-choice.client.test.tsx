import { act } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { useForm } from 'react-hook-form';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { registerChoice } from './early-choice.client.ts';

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);

const ways = ['by post', 'by bike', 'by hand'] as const;
const send = vi.fn();

interface ParcelProps {
  readonly by: string;
}

function Parcel({ by }: ParcelProps) {
  const form = useForm({ values: { by }, resetOptions: { keepDirtyValues: true } });
  return (
    <form onSubmit={form.handleSubmit(async (values) => send(values))}>
      {ways.map((way) => (
        <label key={way}>
          <input
            type="radio"
            value={way}
            defaultChecked={way === 'by post'}
            {...registerChoice(form, 'by')}
          />
          {way}
        </label>
      ))}
      <button type="submit">Send</button>
    </form>
  );
}

let root: Root | undefined;
let container: HTMLElement;

function choice(way: (typeof ways)[number]): HTMLInputElement {
  return container.querySelector(`[value="${way}"]`) as HTMLInputElement;
}

function chosen(): string[] {
  return ways.filter((way) => choice(way).checked);
}

async function arriveAfter(early: () => void): Promise<void> {
  container = document.createElement('div');
  container.innerHTML = renderToString(<Parcel by="by post" />);
  document.body.append(container);
  early();
  await act(async () => {
    root = hydrateRoot(container, <Parcel by="by post" />);
  });
}

async function expectSent(by: string): Promise<void> {
  await userEvent.click(page.getByRole('button', { name: 'Send' }));
  await vi.waitFor(() => expect(send).toHaveBeenCalledExactlyOnceWith({ by }));
}

afterEach(() => {
  act(() => root?.unmount());
  container.remove();
  vi.clearAllMocks();
});

describe('a choice between a few ways', () => {
  it.each(['by bike', 'by hand'] as const)(
    'is kept when it was made before the scripts arrived: %s',
    async (way) => {
      await arriveAfter(() => choice(way).click());

      expect(chosen()).toEqual([way]);
      await expectSent(way);
    }
  );

  it('stays with the person when the page brings another one', async () => {
    await arriveAfter(() => choice('by hand').click());

    await act(async () => root?.render(<Parcel by="by bike" />));

    expect(chosen()).toEqual(['by hand']);
  });

  it('starts from the one of the page, follows it, and takes a later choice', async () => {
    await arriveAfter(() => undefined);
    expect(chosen()).toEqual(['by post']);

    await act(async () => root?.render(<Parcel by="by bike" />));
    expect(chosen()).toEqual(['by bike']);

    await userEvent.click(page.getByRole('radio', { name: 'by hand' }));
    await expectSent('by hand');
  });
});
