import { describe, expect, it } from 'vitest';
import { problemCode } from './api-problems.ts';

describe('the code of a problem', () => {
  it('is what the API answered, and nothing for any other failure', () => {
    expect(problemCode({ status: 409, code: 'season.exists' })).toBe('season.exists');
    expect(problemCode({ code: 409 })).toBeUndefined();
    expect(problemCode(new Error('offline'))).toBeUndefined();
    expect(problemCode(undefined)).toBeUndefined();
    expect(problemCode(null)).toBeUndefined();
  });
});
