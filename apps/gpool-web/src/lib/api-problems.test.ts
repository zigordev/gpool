import { describe, expect, it } from 'vitest';
import { fieldCode, isAbout, isRefusal, problemCode } from './api-problems.ts';

describe('the code of a problem', () => {
  it('is what the API answered, and nothing for any other failure', () => {
    expect(problemCode({ status: 409, code: 'season.exists' })).toBe('season.exists');
    expect(problemCode({ code: 409 })).toBeUndefined();
    expect(problemCode(new Error('offline'))).toBeUndefined();
    expect(problemCode(undefined)).toBeUndefined();
    expect(problemCode(null)).toBeUndefined();
  });
});

describe('the code of a field', () => {
  it('is what the API says of the first one that it refuses', () => {
    const errors = [
      { in: 'body', code: 'nothing_given' },
      { in: 'body', code: 'too_big' },
    ];
    expect(fieldCode({ code: 'request.invalid', params: { errors } })).toBe('nothing_given');
  });

  it('is nothing where the API names no field', () => {
    for (const params of [{ errors: [] }, { errors: 'none' }, { errors: [null] }, {}, undefined]) {
      expect(fieldCode({ code: 'pool.too_many', params })).toBeUndefined();
    }
    expect(fieldCode(new TypeError('Failed to fetch'))).toBeUndefined();
  });
});

describe('the part that a refused field is about', () => {
  const refused = (...pointers: unknown[]) => ({
    params: { errors: pointers.map((pointer) => ({ in: 'body', pointer, code: 'any' })) },
  });

  it('is found by the start of its place in the document', () => {
    expect(isAbout(refused('/bracket'), 'bracket')).toBe(true);
    expect(isAbout(refused('/bracket/semiFinals/exactMatch'), 'bracket')).toBe(true);
    expect(isAbout(refused('/brackets/final'), 'bracket')).toBe(false);
    expect(isAbout(refused('/matchScores/bracket'), 'bracket')).toBe(false);
  });

  it('is that of the first field, and no part where the API names none', () => {
    expect(isAbout(refused('/matchScores', '/bracket'), 'bracket')).toBe(false);
    for (const error of [refused(), refused(3), new TypeError('Failed to fetch'), undefined]) {
      expect(isAbout(error, 'bracket')).toBe(false);
    }
  });
});

describe('a refusal', () => {
  it.each([400, 401, 403, 404, 409])('is an answer that stays the same, such as %i', (status) => {
    expect(isRefusal({ status, code: 'any' })).toBe(true);
  });

  it.each([408, 429, 500, 502, 503])('is no %i, which may pass', (status) => {
    expect(isRefusal({ status })).toBe(false);
  });

  it('is nothing that never reached the API', () => {
    for (const error of [new TypeError('Failed to fetch'), { status: '404' }, null, undefined]) {
      expect(isRefusal(error)).toBe(false);
    }
  });
});
