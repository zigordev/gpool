import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type Autosave, createAutosave, retryAfterMs } from './autosave.ts';

interface Request {
  readonly target: string;
  readonly value: number;
  readonly answer: (text: string) => Promise<void>;
  readonly fail: (error: unknown) => Promise<void>;
}

const refused = new Error('refused');
const offline = new Error('offline');

let requests: Request[];
let lost: string[];
let autosave: Autosave<string, number, string>;
let close: () => void;

beforeEach(() => {
  vi.useFakeTimers();
  requests = [];
  lost = [];
  autosave = createAutosave({
    keyOf: (target: string) => target,
    save: (target: string, value: number) => {
      const { promise, resolve, reject } = Promise.withResolvers<string>();
      const settle = async (done: () => void) => {
        done();
        await vi.advanceTimersByTimeAsync(0);
      };
      requests.push({
        target,
        value,
        answer: (text) => settle(() => resolve(text)),
        fail: (error) => settle(() => reject(error)),
      });
      return promise;
    },
    isFinal: (error) => error === refused,
  });
  close = autosave.open((target, error) => lost.push(`${target}: ${(error as Error).message}`));
});

afterEach(() => {
  vi.useRealTimers();
});

function sent(): string[] {
  return requests.map(({ target, value }) => `${target}=${value}`);
}

function request(index: number): Request {
  return requests[index] as Request;
}

function shown(target = 'a'): string {
  const entry = autosave.read().get(target);
  return entry === undefined
    ? 'nothing'
    : [entry.value, entry.state, entry.answer].filter((part) => part !== undefined).join(' ');
}

describe('a change', () => {
  it('goes out at once, and is saved when its answer is there', async () => {
    expect(shown()).toBe('nothing');

    autosave.put('a', 1);

    expect(sent()).toEqual(['a=1']);
    expect(shown()).toBe('1 saving');

    await request(0).answer('first');
    expect(shown()).toBe('1 saved first');
    expect(sent()).toEqual(['a=1']);
  });

  it('waits for the one before it, and only the newest of those that wait goes out', async () => {
    for (const value of [1, 2, 3, 4]) {
      autosave.put('a', value);
    }
    expect(sent()).toEqual(['a=1']);
    expect(shown()).toBe('4 saving');

    await request(0).answer('first');
    expect(sent()).toEqual(['a=1', 'a=4']);
    expect(shown()).toBe('4 saving first');

    await request(1).answer('second');
    expect(shown()).toBe('4 saved second');
    expect(sent()).toHaveLength(2);
  });

  it('does not wait for the changes of another thing', async () => {
    autosave.put('a', 1);
    autosave.put('b', 7);
    expect(sent()).toEqual(['a=1', 'b=7']);

    await request(1).answer('b is there');

    expect([shown('a'), shown('b')]).toEqual(['1 saving', '7 saved b is there']);
  });
});

describe('a change that fails for now', () => {
  it('is shown as not saved, and goes out again until it is', async () => {
    autosave.put('a', 1);
    await request(0).fail(offline);
    expect(shown()).toBe('1 unsaved');

    await vi.advanceTimersByTimeAsync(retryAfterMs - 1);
    expect(sent()).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(sent()).toEqual(['a=1', 'a=1']);
    expect(shown()).toBe('1 saving');

    await request(1).fail(offline);
    await vi.advanceTimersByTimeAsync(retryAfterMs);
    await request(2).answer('at last');
    expect(shown()).toBe('1 saved at last');
    await vi.advanceTimersByTimeAsync(10 * retryAfterMs);
    expect(sent()).toHaveLength(3);
    expect(lost).toEqual([]);
  });

  it('gives way to a newer one, which goes out at once', async () => {
    autosave.put('a', 1);
    await request(0).fail(offline);

    autosave.put('a', 2);
    expect(sent()).toEqual(['a=1', 'a=2']);
    expect(shown()).toBe('2 saving');

    await request(1).answer('second');
    await vi.advanceTimersByTimeAsync(10 * retryAfterMs);
    expect(sent()).toHaveLength(2);
  });

  it('takes the newest that waited along, when it goes out again', async () => {
    autosave.put('a', 1);
    autosave.put('a', 2);
    await request(0).fail(offline);
    expect(shown()).toBe('2 unsaved');

    await vi.advanceTimersByTimeAsync(retryAfterMs);

    expect(sent()).toEqual(['a=1', 'a=2']);
  });
});

describe('a change that is refused', () => {
  it('goes, and is told', async () => {
    autosave.put('a', 1);
    autosave.put('b', 7);
    await request(0).fail(refused);

    expect([shown('a'), shown('b')]).toEqual(['nothing', '7 saving']);
    expect(lost).toEqual(['a: refused']);
    await vi.advanceTimersByTimeAsync(10 * retryAfterMs);
    expect(sent()).toHaveLength(2);
  });

  it('takes those that waited behind it along', async () => {
    autosave.put('a', 1);
    autosave.put('a', 2);
    await request(0).fail(refused);

    expect(shown()).toBe('nothing');
    expect(sent()).toEqual(['a=1']);
  });

  it('gives back what was saved last, and the next change goes out as ever', async () => {
    autosave.put('a', 1);
    await request(0).answer('first');
    autosave.put('a', 2);
    await request(1).fail(refused);
    expect(shown()).toBe('1 saved first');
    expect(lost).toEqual(['a: refused']);

    autosave.put('a', 3);
    expect(shown()).toBe('3 saving first');
    await request(2).answer('third');
    expect(shown()).toBe('3 saved third');
  });
});

describe('sending now', () => {
  it('sends what waits, also beside one that has no answer yet, and never lets the older one win', async () => {
    autosave.put('a', 1);
    autosave.put('a', 2);
    autosave.sendNow();
    expect(sent()).toEqual(['a=1', 'a=2']);

    await request(1).answer('second');
    expect(shown()).toBe('2 saved second');
    await request(0).answer('first');
    expect(shown()).toBe('2 saved second');

    autosave.sendNow();
    expect(sent()).toHaveLength(2);
  });

  it('waits for the newest when the older one fails', async () => {
    autosave.put('a', 1);
    autosave.put('a', 2);
    autosave.sendNow();

    await request(0).fail(offline);
    expect(shown()).toBe('2 saving');
    await request(1).answer('second');
    expect(shown()).toBe('2 saved second');
  });

  it('leaves a refused change alone when an older one is answered after it', async () => {
    autosave.put('a', 1);
    autosave.put('a', 2);
    autosave.sendNow();

    await request(1).fail(refused);
    await request(0).answer('first');

    expect(shown()).toBe('nothing');
    expect(lost).toEqual(['a: refused']);
  });

  it('does not wait for the next try', async () => {
    autosave.put('a', 1);
    await request(0).fail(offline);

    autosave.sendNow();
    expect(sent()).toEqual(['a=1', 'a=1']);
    await request(1).answer('there');
    await vi.advanceTimersByTimeAsync(10 * retryAfterMs);

    expect(sent()).toHaveLength(2);
    expect(shown()).toBe('1 saved there');
  });
});

describe('closing', () => {
  it('sends what waits a last time, and tells what is not saved then', async () => {
    autosave.put('a', 1);
    await request(0).fail(offline);
    autosave.put('b', 7);

    close();
    expect(sent()).toEqual(['a=1', 'b=7', 'a=1']);
    await request(1).answer('b is there');
    await request(2).fail(offline);

    expect(lost).toEqual(['a: offline']);
    await vi.advanceTimersByTimeAsync(10 * retryAfterMs);
    expect(sent()).toHaveLength(3);
  });

  it('is undone by opening again', async () => {
    close();
    autosave.open((target) => lost.push(`${target} again`));
    autosave.put('a', 1);
    await request(0).fail(offline);
    expect(shown()).toBe('1 unsaved');

    await vi.advanceTimersByTimeAsync(retryAfterMs);
    await request(1).fail(refused);
    expect(lost).toEqual(['a again']);
  });
});

describe('what is read', () => {
  it('stays the same until something changes, and a listener hears of each change', async () => {
    const listener = vi.fn();
    const stop = autosave.subscribe(listener);
    const before = autosave.read();
    expect(autosave.read()).toBe(before);

    autosave.put('a', 1);
    expect(listener).toHaveBeenCalledTimes(1);
    const after = autosave.read();
    expect(after).not.toBe(before);
    expect(autosave.read()).toBe(after);
    expect(before.size).toBe(0);

    stop();
    await request(0).answer('first');
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
