import { z } from 'zod';

const EmailSchema = z.string().trim().toLowerCase().email().max(255);
const PasswordSchema = z.string().min(8).max(128);

export const RegisterInputSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: EmailSchema,
  password: PasswordSchema,
});

export const LoginInputSchema = z.object({
  email: EmailSchema,
  password: z.string().min(1).max(128),
});

export const ForgotPasswordInputSchema = z.object({
  email: EmailSchema,
});

export const ResetPasswordInputSchema = z.object({
  token: z.string().trim().min(1).max(512),
  password: PasswordSchema,
});

export const UserProfileSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  email: z.string().email(),
  plan: z.enum(['free', 'pro']),
  role: z.enum(['user', 'admin']),
  avatarUrl: z.string().url().nullable().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type RegisterInput = z.infer<typeof RegisterInputSchema>;
export type LoginInput = z.infer<typeof LoginInputSchema>;
export type ForgotPasswordInput = z.infer<typeof ForgotPasswordInputSchema>;
export type ResetPasswordInput = z.infer<typeof ResetPasswordInputSchema>;
export type UserProfile = z.infer<typeof UserProfileSchema>;
