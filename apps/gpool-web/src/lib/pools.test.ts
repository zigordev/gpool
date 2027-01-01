import { describe, expect, it } from 'vitest';
import { classic, family, fourThreeTwo, office } from '../../test/pools.ts';
import {
  codeIn,
  joinPath,
  memberPath,
  playsBracket,
  poolHome,
  poolMatchPath,
  poolPath,
  rulesFor,
  shortIdIn,
} from './pools.ts';

describe('the address of a pool', () => {
  it('holds its short id, and then the place', () => {
    expect(poolPath('k7qp4dxm')).toBe('/p/k7qp4dxm');
    expect(poolPath('k7qp4dxm', '/history')).toBe('/p/k7qp4dxm/history');
    expect(poolHome('k7qp4dxm')).toBe('/p/k7qp4dxm/matches');
    expect(poolMatchPath('k7qp4dxm', 'final')).toBe('/p/k7qp4dxm/matches/final');
    expect(memberPath('k7qp4dxm', 'ada')).toBe('/p/k7qp4dxm/members/ada');
  });

  it('says which pool a page belongs to, and nothing for a page of no pool', () => {
    expect(shortIdIn('/p/k7qp4dxm')).toBe('k7qp4dxm');
    expect(shortIdIn('/p/k7qp4dxm/history')).toBe('k7qp4dxm');
    for (const pathname of ['/', '/p', '/p/', '/pools', '/pools/new', '/account/p/k7qp4dxm']) {
      expect(shortIdIn(pathname)).toBeUndefined();
    }
  });
});

describe('the games of a pool', () => {
  it('hold the bracket or not', () => {
    expect(playsBracket(office)).toBe(true);
    expect(playsBracket(family)).toBe(false);
  });

  it('decide which rules a set brings', () => {
    expect(rulesFor(classic, office)).toEqual(classic);
    expect(rulesFor(classic, family)).toEqual({ matchScores: classic.matchScores });
    expect(rulesFor(fourThreeTwo, office)).toEqual(fourThreeTwo);
  });
});

describe('the code of an invite link', () => {
  it.each([
    'k7qp4dxm',
    'K7QP-4DXM',
    ' k7qp 4dxm ',
    'k7qp%204dxm',
    'https://gpool.example.com/join?code=K7QP-4DXM',
    'gpool.example.com/es/join?from=chat&code=k7qp-4dxm&more=1#top',
    'Join us! https://gpool.example.com/join?code=K7QP-4DXM See you there',
  ])('is found in "%s"', (text) => {
    expect(codeIn(text)).toBe('K7QP4DXM');
  });

  it('is nothing in a text without a letter or a digit, and never a fault', () => {
    expect(codeIn(' - ')).toBe('');
    expect(codeIn('%E0%A4%')).toBe('');
  });

  it('is easy to read in the address of its page', () => {
    expect(joinPath('k7qp4dxm')).toBe('/join?code=K7QP-4DXM');
    expect(joinPath('K7QP-4DXM')).toBe('/join?code=K7QP-4DXM');
    expect(joinPath('abcdef')).toBe('/join?code=ABCD-EF');
  });
});
