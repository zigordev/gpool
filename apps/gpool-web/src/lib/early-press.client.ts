import { useEffect, useEffectEvent, useState } from 'react';
import type { Path, PathValue, UseFormReturn } from 'react-hook-form';

export function useKeptPress(send: (typed: FormData) => void): (typed: FormData) => void {
  const [kept, setKept] = useState<FormData | null>(null);
  const sendKept = useEffectEvent(send);

  useEffect(() => {
    if (kept !== null) {
      setKept(null);
      sendKept(kept);
    }
  }, [kept]);

  return setKept;
}

export function useEarlyPress<Fields extends Record<string, string | boolean>>(
  { getValues, setValue }: Pick<UseFormReturn<Fields>, 'getValues' | 'setValue'>,
  send: () => Promise<void>
): (typed: FormData) => void {
  return useKeptPress((typed) => {
    for (const [name, value] of Object.entries(getValues())) {
      const given = typeof value === 'boolean' ? typed.has(name) : typed.get(name);
      if (given !== null) {
        setValue(name as Path<Fields>, given as PathValue<Fields, Path<Fields>>, {
          shouldDirty: true,
        });
      }
    }
    void send();
  });
}
