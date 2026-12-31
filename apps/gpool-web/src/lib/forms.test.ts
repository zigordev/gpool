import { describe, expect, it } from 'vitest';
import {
  codeFields,
  emailFields,
  inviteFields,
  lockFields,
  matchFields,
  newPasswordFields,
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

  it('holds the password that replaces a forgotten one to the same length', async () => {
    expect((await resolve(newPasswordFields, { password: 'x'.repeat(14) })).errors).toEqual({
      password: { type: 'too_small', message: 'password-too-short' },
    });
    expect(await resolve(newPasswordFields, { password: 'x'.repeat(15) })).toEqual({
      values: { password: 'x'.repeat(15) },
      errors: {},
    });
  });

  it('asks for an email address alone when the password is forgotten', async () => {
    expect(await resolve(emailFields, { email: ' ada@example.com ' })).toEqual({
      values: { email: 'ada@example.com' },
      errors: {},
    });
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

  it('takes the code of an invite link, or the whole link, and says so when there is none in it', async () => {
    const link = 'https://gpool.example.com/es/join?code=K7QP-4DXM';
    const taken = { values: { code: 'K7QP4DXM' }, errors: {} };

    expect(await resolve(inviteFields, { code: ' k7qp-4dxm ' })).toEqual(taken);
    expect(await resolve(inviteFields, { code: link })).toEqual(taken);
    expect((await resolve(inviteFields, { code: ' ' })).errors).toEqual({
      code: { type: 'too_small', message: 'required' },
    });
    expect((await resolve(inviteFields, { code: 'K7QP' })).errors).toEqual({
      code: { type: 'custom', message: 'invite-code' },
    });
  });

  it('takes the number of a match and where its teams come from, or neither', async () => {
    const kickOff = '2028-06-30T18:00';
    const nothing = { number: '', homeOrigin: ' ', awayOrigin: '' };
    const typed = { number: ' 37 ', homeOrigin: '1a', awayOrigin: '3 d/e/f' };

    expect(await resolve(matchFields, { kickOff, ...typed })).toEqual({
      values: { kickOff, number: 37, homeOrigin: '1A', awayOrigin: '3DEF' },
      errors: {},
    });
    expect(await resolve(matchFields, { kickOff, ...nothing })).toEqual({
      values: { kickOff, number: null, homeOrigin: null, awayOrigin: null },
      errors: {},
    });
  });

  it.each(['0', '1000', '3a', '-1'])('refuses %j as the number of a match', async (number) => {
    const { errors } = await resolve(matchFields, {
      kickOff: '',
      number,
      homeOrigin: 'A1',
      awayOrigin: 'winner',
    });

    expect(errors).toMatchObject({
      kickOff: { message: 'required' },
      number: { message: 'match-number' },
      homeOrigin: { message: 'origin' },
      awayOrigin: { message: 'origin' },
    });
  });

  it('asks for a date only where picks lock on one', async () => {
    const date = '2028-06-14T18:00';
    const refused = { values: {}, errors: { date: { type: 'custom', message: 'required' } } };

    for (const chosen of [
      { at: 'kick_off', date: '' },
      { at: 'round_start', date },
      { at: 'date', date },
    ]) {
      expect(await resolve(lockFields, chosen)).toEqual({ values: chosen, errors: {} });
    }
    expect(await resolve(lockFields, { at: 'date', date: '' })).toEqual(refused);
  });

  it('takes a code and whether to trust the device', async () => {
    expect(await resolve(codeFields, { code: ' 123456 ', trust: true })).toEqual({
      values: { code: '123456', trust: true },
      errors: {},
    });
  });
});
