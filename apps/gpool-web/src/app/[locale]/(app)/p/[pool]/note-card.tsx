import { Card, Icon } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import type { Pool } from '../../../../../lib/pools.ts';
import { EditLink } from './edit-link.tsx';
import { useMoments } from './moments.ts';
import styles from './note-card.module.css';

export interface NoteCardProps {
  readonly shortId: string;
  readonly note: NonNullable<Pool['note']>;
  readonly canEdit: boolean;
}

export function NoteCard({ shortId, note: { text, by, pinnedAt }, canEdit }: NoteCardProps) {
  const t = useTranslations('pool');
  const { momentOf } = useMoments();
  const when = momentOf(pinnedAt);
  return (
    <Card
      title={
        <h2 className={styles.pinned}>
          <Icon name="megaphone" />
          {by === null ? t('pinned', { when }) : t('pinnedBy', { name: by, when })}
        </h2>
      }
      end={canEdit ? <EditLink shortId={shortId} what="note" /> : undefined}
    >
      <p className={styles.note}>{text}</p>
    </Card>
  );
}
