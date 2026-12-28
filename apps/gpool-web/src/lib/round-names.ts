import { getTranslations } from 'next-intl/server';
import type { Round } from './seasons.ts';

export async function roundNames(): Promise<(round: Pick<Round, 'kind' | 'position'>) => string> {
  const t = await getTranslations('rounds');
  return ({ kind, position }) => {
    switch (kind) {
      case 'matchday':
        return t('matchday', { number: position });
      case 'round_of_32':
        return t('roundOf32');
      case 'round_of_16':
        return t('roundOf16');
      case 'quarter_finals':
        return t('quarterFinals');
      case 'semi_finals':
        return t('semiFinals');
      case 'third_place':
        return t('thirdPlace');
      case 'final':
        return t('final');
    }
  };
}
