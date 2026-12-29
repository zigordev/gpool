import { describe, expect, it } from 'vitest';
import { localPath, withNext } from './paths.ts';

describe('localPath', () => {
  it('keeps a path on this site, and sends anything else to the start page', () => {
    expect(localPath('/pools?view=all')).toBe('/pools?view=all');
    expect(localPath('//evil.example/steal')).toBe('/');
    expect(localPath('https://evil.example')).toBe('/');
    expect(localPath(undefined)).toBe('/');
    expect(localPath(null)).toBe('/');
    expect(localPath(undefined, '/account')).toBe('/account');
  });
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
