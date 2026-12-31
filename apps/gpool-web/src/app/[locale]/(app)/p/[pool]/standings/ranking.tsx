import {
  Avatar,
  Card,
  List,
  ListRow,
  Movement,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '@zigordev/ui';
import { useFormatter, useTranslations } from 'next-intl';
import { Link } from '../../../../../../lib/link.ts';
import type { MovedStanding, Rules, Standing } from '../../../../../../lib/pools.ts';
import page from '../../../layout.module.css';
import { useMatchScoreLines } from '../../../rule-lines.ts';
import styles from './standings.module.css';

interface MarkProps {
  readonly by: number;
}

export interface RankingProps {
  readonly members: readonly (Standing & Partial<Pick<MovedStanding, 'movement'>>)[];
  readonly rules: Rules;
  readonly pathOf: (memberId: string) => string;
  readonly gained?: boolean;
}

function Mark({ by }: MarkProps) {
  const t = useTranslations('standings');
  const count = Math.abs(by);
  return (
    <Movement
      by={by}
      label={by > 0 ? t('up', { count }) : by < 0 ? t('down', { count }) : t('same')}
    />
  );
}

export function Ranking({ members, rules, pathOf, gained = false }: RankingProps) {
  const t = useTranslations('standings');
  const people = useTranslations('members');
  const format = useFormatter();
  const lines = useMatchScoreLines(rules);
  const moved = members.some(({ movement }) => typeof movement === 'number');
  const shown = members.map(({ name, points, movement, ...member }) => ({
    ...member,
    name,
    mark: moved ? <Mark by={movement ?? 0} /> : null,
    who: member.you ? people('you', { name }) : name,
    points: format.number(points, { signDisplay: gained ? 'exceptZero' : 'auto' }),
  }));
  return (
    <>
      <Card className={styles.list}>
        <List aria-label={t('byPoints')}>
          {shown.map(({ id, position, name, who, you, points, mark }) => (
            <ListRow
              key={id}
              render={<Link href={pathOf(id)} prefetch={false} />}
              current={you}
              position={position}
              lead={
                <>
                  {mark}
                  <Avatar name={name} />
                </>
              }
              title={who}
              value={points}
            />
          ))}
        </List>
      </Card>
      <Table caption={t('byPoints')} layout="stack" className={`${page.wide} ${styles.table}`}>
        <TableHead>
          <TableRow>
            <TableHeaderCell numeric>{t('place')}</TableHeaderCell>
            {moved ? (
              <TableHeaderCell>
                <span className="ds-visually-hidden">{t('movement')}</span>
              </TableHeaderCell>
            ) : null}
            <TableHeaderCell>{t('member')}</TableHeaderCell>
            {lines.map(({ line, counted }) => (
              <TableHeaderCell key={line} numeric>
                {counted}
              </TableHeaderCell>
            ))}
            <TableHeaderCell numeric>{t('points')}</TableHeaderCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {shown.map(({ id, position, who, you, matchScores, points, mark }) => (
            <TableRow key={id} current={you}>
              <TableCell numeric>{position}</TableCell>
              {moved ? <TableCell>{mark}</TableCell> : null}
              <TableCell rowHeader className={styles.name}>
                <Link href={pathOf(id)} prefetch={false}>
                  {who}
                </Link>
              </TableCell>
              {lines.map(({ line }) => (
                <TableCell key={line} numeric>
                  {matchScores[line]}
                </TableCell>
              ))}
              <TableCell numeric>
                <strong>{points}</strong>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </>
  );
}
