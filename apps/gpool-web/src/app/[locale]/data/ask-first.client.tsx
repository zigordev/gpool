'use client';

import { Alert, Button } from '@zigordev/ui';
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import styles from '../layout.module.css';

export interface AskFirstTexts {
  readonly start: string;
  readonly question: string;
  readonly confirm: string;
  readonly keep: string;
  readonly failed: string;
}

export interface AskFirstProps {
  readonly texts: AskFirstTexts;
  readonly onConfirm: () => Promise<void>;
}

export function AskFirst({ texts, onConfirm }: AskFirstProps) {
  const start = useRef<HTMLButtonElement>(null);
  const keep = useRef<HTMLButtonElement>(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  function ask() {
    flushSync(() => {
      setAsking(true);
      setFailed(false);
    });
    keep.current?.focus();
  }

  function stop() {
    flushSync(() => setAsking(false));
    start.current?.focus();
  }

  async function confirm() {
    setBusy(true);
    setFailed(false);
    try {
      await onConfirm();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  if (!asking) {
    return (
      <div className={styles.actions}>
        <Button ref={start} variant="outline" tone="danger" onClick={ask}>
          {texts.start}
        </Button>
      </div>
    );
  }
  return (
    <Alert tone="warning" title={texts.question}>
      <div className={styles.actions}>
        <Button tone="danger" onClick={confirm} loading={busy}>
          {texts.confirm}
        </Button>
        <Button ref={keep} variant="ghost" tone="neutral" onClick={stop} disabled={busy}>
          {texts.keep}
        </Button>
      </div>
      {failed ? <p>{texts.failed}</p> : null}
    </Alert>
  );
}
