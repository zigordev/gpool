'use client';

import { Alert, Button } from '@zigordev/ui';
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import styles from './layout.module.css';

export interface AskFirstTexts {
  readonly start: string;
  readonly question: string;
  readonly confirm: string;
  readonly keep: string;
  readonly failed: string;
}

export interface AskFirstProps {
  readonly texts: AskFirstTexts;
  readonly tone?: 'danger' | 'neutral';
  readonly staysAfterwards?: boolean;
  readonly onConfirm: () => Promise<void>;
  readonly refusalOf?: (error: unknown) => string | undefined;
}

export function AskFirst({
  texts,
  tone = 'danger',
  staysAfterwards = false,
  onConfirm,
  refusalOf,
}: AskFirstProps) {
  const start = useRef<HTMLButtonElement>(null);
  const keep = useRef<HTMLButtonElement>(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  function ask() {
    flushSync(() => {
      setAsking(true);
      setFailure(null);
    });
    keep.current?.focus();
  }

  function stop() {
    flushSync(() => setAsking(false));
    start.current?.focus();
  }

  async function confirm() {
    setBusy(true);
    setFailure(null);
    try {
      await onConfirm();
    } catch (error) {
      setFailure(refusalOf?.(error) ?? texts.failed);
      setBusy(false);
      return;
    }
    if (staysAfterwards) {
      setBusy(false);
      stop();
    }
  }

  if (!asking) {
    return (
      <div className={styles.actions}>
        <Button ref={start} variant="outline" tone={tone} onClick={ask}>
          {texts.start}
        </Button>
      </div>
    );
  }
  return (
    <Alert tone="warning" title={texts.question}>
      <div className={styles.actions}>
        <Button tone={tone} onClick={confirm} loading={busy}>
          {texts.confirm}
        </Button>
        <Button ref={keep} variant="ghost" tone="neutral" onClick={stop} disabled={busy}>
          {texts.keep}
        </Button>
      </div>
      {failure === null ? null : <p>{failure}</p>}
    </Alert>
  );
}
