import * as z from 'zod';
import { poolMemberSchema, poolParams } from '../pools/schemas.ts';

export const mostAdmins = 10;

export const poolMemberParams = z.strictObject({ ...poolParams.shape, memberId: z.uuid() });

export const updatePoolMemberBody = z.strictObject({ role: poolMemberSchema.shape.role });
