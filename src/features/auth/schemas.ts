import { z } from 'zod';

// Les messages sont des clés de traduction.
export const emailSchema = z.string().trim().pipe(z.email('validation.email'));

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'validation.required'),
});

export const forgotSchema = z.object({ email: emailSchema });

const newPassword = {
  password: z.string().min(12, 'validation.passwordLength'),
  confirmation: z.string(),
};
const sameTwice = (v: { password: string; confirmation: string }) => v.password === v.confirmation;
const mismatch = { path: ['confirmation'], message: 'validation.passwordMismatch' };

/** current est ignoré après un lien de récupération, exigé sinon. */
export const passwordSchema = (needsCurrent: boolean) =>
  z
    .object({
      current: needsCurrent ? z.string().min(1, 'validation.required') : z.string(),
      ...newPassword,
    })
    .refine(sameTwice, mismatch);

export const profileSchema = z.object({
  displayName: z.string().trim().min(1, 'validation.nameLength').max(60, 'validation.nameLength'),
});
