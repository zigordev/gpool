import {
  Avatar,
  Card,
  List,
  ListRow,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '@zigordev/ui';
import { useFormatter, useTranslations } from 'next-intl';
import { Link } from '../../../../../../lib/link.ts';
import type { Rules, Standing } from '../../../../../../lib/pools.ts';
import page from '../../../layout.module.css';
import { useMatchScoreLines } from '../../../rule-lines.ts';
import styles from './standings.module.css';

export interface RankingProps {
  readonly members: readonly Standing[];
  readonly rules: Rules;
  readonly pathOf: (memberId: string) => string;
  readonly gained?: boolean;
}

export function Ranking({ members, rules, pathOf, gained = false }: RankingProps) {
  const t = useTranslations('standings');
  const people = useTranslations('members');
  const format = useFormatter();
  const lines = useMatchScoreLines(rules);
  const shown = members.map(({ name, points, ...member }) => ({
    ...member,
    name,
    who: member.you ? people('you', { name }) : name,
    points: format.number(points, { signDisplay: gained ? 'exceptZero' : 'auto' }),
  }));
  return (
    <>
      <Card className={styles.list}>
        <List aria-label={t('byPoints')}>
          {shown.map(({ id, position, name, who, you, points }) => (
            <ListRow
              key={id}
              render={<Link href={pathOf(id)} prefetch={false} />}
              current={you}
              position={position}
              lead={<Avatar name={name} />}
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
          {shown.map(({ id, position, who, you, matchScores, points }) => (
            <TableRow key={id} current={you}>
              <TableCell numeric>{position}</TableCell>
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
