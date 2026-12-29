import { describe, expect, it } from 'vitest';
import { localPath, withNext } from './paths.ts';

describe('localPath', () => {
  it('keeps a page of this site, with its query and its place on the page', () => {
    expect(localPath('/pools?view=all')).toBe('/pools?view=all');
    expect(localPath('/join?code=K7QP-4DXM#rules')).toBe('/join?code=K7QP-4DXM#rules');
    expect(localPath('/pools?name=Peña')).toBe('/pools?name=Pe%C3%B1a');
    expect(localPath('/pools?next=%2Fjoin%5C')).toBe('/pools?next=%2Fjoin%5C');
  });

  it('gives the start page, or the one it is told, when there is none', () => {
    expect(localPath(undefined)).toBe('/');
    expect(localPath(null)).toBe('/');
    expect(localPath('')).toBe('/');
    expect(localPath(undefined, '/account')).toBe('/account');
    expect(localPath(['/pools', '/account'])).toBe('/');
  });

  it.each([
    'https://evil.example',
    'javascript:alert(1)',
    'evil.example',
    '//',
    '//evil.example/steal',
    '/\\evil.example',
    '/\\/evil.example',
    '/\t/evil.example',
    '/\n/evil.example',
    '/.//evil.example',
    '/%2e//evil.example',
    '/pools/..//evil.example',
  ])('never leads to another site: %j', (address) => {
    expect(localPath(address)).toBe('/');
  });

  it.each(['/pools%2Fnew', '/pools%5cnew', '/pools?name=a\\b', '/pools#a\\b'])(
    'gives no address that the sign-in service refuses: %j',
    (address) => {
      expect(localPath(address)).toBe('/');
    }
  );
});

describe('withNext', () => {
  it('takes along the page that a person asked for, and nothing for the start page', () => {
    expect(withNext('/sign-up', '/join?code=K7QP-4DXM')).toBe(
      '/sign-up?next=%2Fjoin%3Fcode%3DK7QP-4DXM'
    );
    expect(withNext('/sign-in', '/pools?a=1&b=2')).toBe('/sign-in?next=%2Fpools%3Fa%3D1%26b%3D2');
    expect(withNext('/sign-up', '/')).toBe('/sign-up');
  });
});
