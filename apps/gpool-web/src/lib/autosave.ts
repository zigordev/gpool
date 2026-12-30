export type SavingState = 'saving' | 'saved' | 'unsaved';

export interface Entry<Value, Answer> {
  readonly value: Value;
  readonly state: SavingState;
  readonly answer: Answer | undefined;
}

export type Entries<Value, Answer> = ReadonlyMap<string, Entry<Value, Answer>>;

export type OnLost<Target> = (target: Target, error: unknown) => void;

export interface AutosaveOptions<Target, Value, Answer> {
  readonly keyOf: (target: Target) => string;
  readonly save: (target: Target, value: Value) => Promise<Answer>;
  readonly isFinal: (error: unknown) => boolean;
}

export interface Autosave<Target, Value, Answer> {
  readonly open: (onLost: OnLost<Target>) => () => void;
  readonly put: (target: Target, value: Value) => void;
  readonly sendNow: () => void;
  readonly subscribe: (listener: () => void) => () => void;
  readonly read: () => Entries<Value, Answer>;
}

interface Saved<Value, Answer> {
  readonly version: number;
  readonly value: Value;
  readonly answer: Answer;
}

interface Row<Target, Value, Answer> {
  readonly target: Target;
  value: Value;
  version: number;
  sent: number;
  underway: number;
  saved: Saved<Value, Answer> | undefined;
  retry: ReturnType<typeof setTimeout> | undefined;
}

export const retryAfterMs = 5_000;

export function createAutosave<Target, Value, Answer>({
  keyOf,
  save,
  isFinal,
}: AutosaveOptions<Target, Value, Answer>): Autosave<Target, Value, Answer> {
  type OneRow = Row<Target, Value, Answer>;

  const rows = new Map<string, OneRow>();
  const listeners = new Set<() => void>();
  let entries: Entries<Value, Answer> = new Map();
  let isOpen = false;
  let tellLost: OnLost<Target> | undefined;

  function stateOf({ version, saved, retry }: OneRow): SavingState {
    if (saved?.version === version) {
      return 'saved';
    }
    return retry === undefined ? 'saving' : 'unsaved';
  }

  function publish(next: Entries<Value, Answer>): void {
    entries = next;
    for (const listener of listeners) {
      listener();
    }
  }

  function show(key: string, row: OneRow): void {
    const entry = { value: row.value, state: stateOf(row), answer: row.saved?.answer };
    publish(new Map(entries).set(key, entry));
  }

  function lose(key: string, row: OneRow, error: unknown): void {
    if (row.saved === undefined) {
      rows.delete(key);
      publish(new Map([...entries].filter(([other]) => other !== key)));
    } else {
      row.value = row.saved.value;
      row.saved = { ...row.saved, version: row.version };
      show(key, row);
    }
    tellLost?.(row.target, error);
  }

  async function send(key: string, row: OneRow): Promise<void> {
    const { target, value, version } = row;
    clearTimeout(row.retry);
    row.retry = undefined;
    row.sent = version;
    row.underway += 1;
    show(key, row);
    try {
      const answer = await save(target, value);
      row.underway -= 1;
      if (rows.get(key) !== row) {
        return;
      }
      if (version > (row.saved?.version ?? 0)) {
        row.saved = { version, value, answer };
      }
      if (row.sent < row.version && row.underway === 0) {
        void send(key, row);
      } else {
        show(key, row);
      }
    } catch (error) {
      row.underway -= 1;
      if (version < row.sent) {
        return;
      }
      if (isFinal(error) || !isOpen) {
        lose(key, row, error);
      } else {
        row.retry = setTimeout(() => void send(key, row), retryAfterMs);
        show(key, row);
      }
    }
  }

  function sendNow(): void {
    for (const [key, row] of rows) {
      if (row.sent < row.version || row.retry !== undefined) {
        void send(key, row);
      }
    }
  }

  return {
    open(onLost) {
      tellLost = onLost;
      isOpen = true;
      return () => {
        isOpen = false;
        sendNow();
      };
    },
    put(target, value) {
      const key = keyOf(target);
      const row = rows.get(key) ?? {
        target,
        value,
        version: 0,
        sent: 0,
        underway: 0,
        saved: undefined,
        retry: undefined,
      };
      rows.set(key, row);
      row.value = value;
      row.version += 1;
      if (row.underway === 0) {
        void send(key, row);
      } else {
        show(key, row);
      }
    },
    sendNow,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    read: () => entries,
  };
}
