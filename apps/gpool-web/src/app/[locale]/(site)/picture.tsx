import { AppPicture, Avatar, Card, List, ListRow, Pill, Tile, Tiles } from '@zigordev/ui';
import { useLocale, useTranslations } from 'next-intl';
import { Logo } from '../logo.tsx';

const own = { name: 'Marta', points: 117 };
const ranking = [{ name: 'Ane', points: 124 }, { name: 'Leo', points: 121 }, own];

export function Picture() {
  const locale = useLocale();
  const t = useTranslations('front');
  const nav = useTranslations('nav');
  const days = useTranslations('days');
  const rounds = useTranslations('rounds');
  const matches = useTranslations('matches');
  const match = useTranslations('match');
  const rules = useTranslations('rules');
  const standings = useTranslations('standings');
  const countries = new Intl.DisplayNames(locale, { type: 'region' });
  return (
    <AppPicture
      label={t('pictureLabel')}
      start={
        <>
          <Logo size={20} />
          {t('picturePool')}
        </>
      }
      end={<Avatar name="Marta Ruiz" size="sm" />}
      title={rounds('matchday', { number: 2 })}
    >
      <Tiles layout="row">
        <Tile label={standings('thisRound')} value="+25" />
        <Tile label={standings('place')} value={matches('placeOf', { place: 3, count: 14 })} />
      </Tiles>
      <Card
        label={`${days('today')}, 18:00 · ${matches('finished')}`}
        title={`${countries.of('FR')} ${match('score', { home: 3, away: 1 })} ${countries.of('BR')}`}
        end={<Pill tone="success">{t('picturePoints')}</Pill>}
      >
        {`${matches('yourPick', { home: 3, away: 1 })} · ${rules('exactScore')}`}
      </Card>
      <Card
        label={`${days('today')}, 21:00`}
        title={`${countries.of('ES')} – ${countries.of('IT')}`}
        end={<Pill>{matches('yourPick', { home: 1, away: 1 })}</Pill>}
      />
      <Card title={nav('standings')}>
        <List>
          {ranking.map((person, index) => (
            <ListRow
              key={person.name}
              current={person === own}
              position={index + 1}
              lead={<Avatar name={person.name} size="sm" />}
              title={person.name}
              value={person.points}
            />
          ))}
        </List>
      </Card>
    </AppPicture>
  );
}
