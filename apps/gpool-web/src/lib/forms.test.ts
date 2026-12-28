import { describe, expect, it } from 'vitest';
import {
  codeFields,
  newSeasonFields,
  signInFields,
  signUpFields,
  teamFields,
  zodResolver,
} from './forms.ts';

type Resolve = (values: unknown) => Promise<{ values: unknown; errors: unknown }>;

function resolve(schema: Parameters<typeof zodResolver>[0], values: unknown) {
  return (zodResolver(schema) as unknown as Resolve)(values);
}

describe('the resolver', () => {
  it('gives the parsed values, trimmed, when every field holds', async () => {
    expect(await resolve(signInFields, { email: ' ada@example.com ', password: 'secret' })).toEqual(
      {
        values: { email: 'ada@example.com', password: 'secret' },
        errors: {},
      }
    );
  });

  it('names the first problem of each field, as a code the page puts into words', async () => {
    const result = await resolve(signUpFields, {
      name: '  ',
      email: 'not-an-address',
      password: '',
    });

    expect(result).toEqual({
      values: {},
      errors: {
        name: { type: 'too_small', message: 'required' },
        email: { type: 'invalid_format', message: 'email' },
        password: { type: 'too_small', message: 'required' },
      },
    });
  });

  it('holds a new password between 15 and 128 characters', async () => {
    const short = await resolve(signUpFields, {
      name: 'Ada',
      email: 'ada@example.com',
      password: 'x'.repeat(14),
    });
    const long = await resolve(signUpFields, {
      name: 'Ada',
      email: 'ada@example.com',
      password: 'x'.repeat(129),
    });

    expect(short.errors).toEqual({
      password: { type: 'too_small', message: 'password-too-short' },
    });
    expect(long.errors).toEqual({ password: { type: 'too_big', message: 'password-too-long' } });
  });

  it('takes a new season with a size that the API knows, and asks for every name', async () => {
    const season = { nameEn: ' Euro ', nameEs: 'Eurocopa', season: '2028', teams: '24' };

    expect(await resolve(newSeasonFields, { ...season, thirdPlace: false })).toEqual({
      values: { ...season, nameEn: 'Euro', thirdPlace: false },
      errors: {},
    });
    expect(await resolve(newSeasonFields, { ...season, nameEs: '', thirdPlace: true })).toEqual({
      values: {},
      errors: { nameEs: { type: 'too_small', message: 'required' } },
    });
  });

  it('holds the name of a team to the length that the API takes', async () => {
    const { errors } = await resolve(teamFields, { nameEn: 'x'.repeat(61), nameEs: 'Spain' });

    expect(errors).toMatchObject({ nameEn: { type: 'too_big' } });
  });

  it('takes a code and whether to trust the device', async () => {
    expect(await resolve(codeFields, { code: ' 123456 ', trust: true })).toEqual({
      values: { code: '123456', trust: true },
      errors: {},
    });
  });
});
