import { expect, it } from 'vitest';
import { originIn, originSign } from './origins.ts';

it('tells a place in a group from the winner or the loser of a match', () => {
  expect(originIn('1A')).toEqual({ from: 'group', place: 1, groups: ['A'] });
  expect(originIn('3ADEF')).toEqual({ from: 'group', place: 3, groups: ['A', 'D', 'E', 'F'] });
  expect(originIn('W37')).toEqual({ from: 'winner', match: 37 });
  expect(originIn('L101')).toEqual({ from: 'loser', match: 101 });
});

it.each(['1A', '3ADEF', 'W1', 'L999'])('takes the sign %s', (sign) => {
  expect(sign).toMatch(originSign);
});

it.each(['', 'A1', '0A', '1', '1a', 'W', 'W0', 'W1000', 'X12', '3A/B', ' 1A'])(
  'takes no sign %j',
  (sign) => {
    expect(sign).not.toMatch(originSign);
  }
);
