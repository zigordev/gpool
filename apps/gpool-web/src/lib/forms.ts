import type { FieldErrors, FieldValues, Resolver } from 'react-hook-form';
import * as z from 'zod';
import { isOrigin, typedOrigin } from './origins.ts';
import {
  codeIn,
  lockRules,
  longestNote,
  longestPoolName,
  ruleSetIds,
  shortestCode,
} from './pools.ts';
import { longest } from './seasons.ts';

z.config({ jitless: true });

export const passwordLength = { shortest: 15, longest: 128 } as const;

export type FieldProblem =
  | 'required'
  | 'email'
  | 'password-too-short'
  | 'password-too-long'
  | 'competition-exists'
  | 'season-exists'
  | 'team-exists'
  | 'player-exists'
  | 'number-taken'
  | 'shirt-number'
  | 'match-number'
  | 'origin'
  | 'invite-code'
  | 'date-passed';

const filled = z.string().trim().min(1, { error: 'required' });
const email = filled.pipe(z.email({ error: 'email' }));
const password = z.string().min(1, { error: 'required' });
const newPassword = password
  .min(passwordLength.shortest, { error: 'password-too-short' })
  .max(passwordLength.longest, { error: 'password-too-long' });

export const signInFields = z.object({ email, password });
export const signUpFields = z.object({
  name: filled,
  email,
  password: newPassword,
});
export const emailFields = z.object({ email });
export const newPasswordFields = z.object({ password: newPassword });
export const codeFields = z.object({ code: filled, trust: z.boolean() });
export const passkeyFields = z.object({ name: filled });
export const passwordFields = z.object({ password });
export const confirmFields = z.object({ code: filled });
export const seasonNamesFields = z.object({
  nameEn: filled.max(longest.competition),
  nameEs: filled.max(longest.competition),
  season: filled.max(longest.season),
});
export const newSeasonFields = seasonNamesFields.extend({
  teams: z.enum(['16', '24', '32', '48']),
  thirdPlace: z.boolean(),
});
export const listFields = z.object({ text: filled });
export const teamFields = z.object({
  nameEn: filled.max(longest.team),
  nameEs: filled.max(longest.team),
});

function numberLike(pattern: RegExp, error: FieldProblem) {
  return z
    .string()
    .trim()
    .regex(pattern, { error })
    .transform((digits) => (digits === '' ? null : Number(digits)));
}

export const playerFields = z.object({
  name: filled.max(longest.player),
  shirtNumber: numberLike(/^(?:[1-9]\d?)?$/, 'shirt-number'),
});

const origin = z
  .string()
  .transform(typedOrigin)
  .refine((sign) => sign === '' || isOrigin(sign), { error: 'origin' })
  .transform((sign) => (sign === '' ? null : sign));
export const matchFields = z.object({
  kickOff: filled,
  number: numberLike(/^(?:[1-9]\d{0,2})?$/, 'match-number'),
  homeOrigin: origin,
  awayOrigin: origin,
});
export const poolFields = z.object({
  name: filled.max(longestPoolName),
  seasonId: z.string(),
  ruleSet: z.enum(ruleSetIds),
});
export const settingsFields = z.object({
  name: poolFields.shape.name,
  note: z.string().trim().max(longestNote),
});
export const lockFields = z
  .object({ at: z.enum(lockRules), date: z.string() })
  .refine(({ at, date }) => at !== 'date' || date !== '', { path: ['date'], error: 'required' });
export const inviteFields = z.object({
  code: filled
    .transform(codeIn)
    .refine((code) => code.length >= shortestCode, { error: 'invite-code' }),
});

export type SignInValues = z.output<typeof signInFields>;
export type SignUpValues = z.output<typeof signUpFields>;
export type EmailValues = z.output<typeof emailFields>;
export type NewPasswordValues = z.output<typeof newPasswordFields>;
export type CodeValues = z.output<typeof codeFields>;
export type PasskeyValues = z.output<typeof passkeyFields>;
export type PasswordValues = z.output<typeof passwordFields>;
export type ConfirmValues = z.output<typeof confirmFields>;

export function zodResolver<Input extends FieldValues, Output extends FieldValues>(
  schema: z.ZodType<Output, Input>
): Resolver<Input, unknown, Output> {
  return async (values) => {
    const result = await schema.safeParseAsync(values);
    if (result.success) {
      return { values: result.data, errors: {} };
    }
    const errors: Record<string, { type: string; message: string }> = {};
    for (const issue of result.error.issues) {
      errors[issue.path.join('.')] ??= { type: issue.code, message: issue.message };
    }
    return { values: {}, errors: errors as FieldErrors<Input> };
  };
}
