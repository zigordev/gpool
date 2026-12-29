import { describe, expect, it } from 'vitest';
import { localPath } from './paths.ts';

describe('localPath', () => {
  it('keeps a path on this site, and sends anything else to the start page', () => {
    expect(localPath('/pools?view=all')).toBe('/pools?view=all');
    expect(localPath('//evil.example/steal')).toBe('/');
    expect(localPath('https://evil.example')).toBe('/');
    expect(localPath(undefined)).toBe('/');
    expect(localPath(undefined, '/account')).toBe('/account');
  });
});
