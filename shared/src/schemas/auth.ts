import { z } from 'zod';

const EmailSchema = z.string().trim().toLowerCase().email().max(255);
export const DisplayNameSchema = z.string().trim().min(2).max(100);
export const PasswordSchema = z.string().min(8).max(128);

export const RegisterInputSchema = z.object({
  name: DisplayNameSchema,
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

export const UserPlanSchema = z.enum(['free', 'pro']);
export const UserRoleSchema = z.enum(['user', 'admin']);

export const UserProfileSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  email: z.string().email(),
  plan: UserPlanSchema,
  role: UserRoleSchema,
  isSuspended: z.boolean().default(false),
  avatarUrl: z.string().url().nullable().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type RegisterInput = z.infer<typeof RegisterInputSchema>;
export type LoginInput = z.infer<typeof LoginInputSchema>;
export type ForgotPasswordInput = z.infer<typeof ForgotPasswordInputSchema>;
export type ResetPasswordInput = z.infer<typeof ResetPasswordInputSchema>;
export type UserPlan = z.infer<typeof UserPlanSchema>;
export type UserRole = z.infer<typeof UserRoleSchema>;
export type UserProfile = z.infer<typeof UserProfileSchema>;
