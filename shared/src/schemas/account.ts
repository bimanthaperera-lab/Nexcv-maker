import { z } from 'zod';
import { DisplayNameSchema, PasswordSchema, UserProfileSchema } from './auth.js';

export const PLAN_MONTHLY_LIMITS = {
  free: { pdfExports: 5, aiSummary: 10, aiBullets: 15 },
  pro: { pdfExports: 100, aiSummary: 200, aiBullets: 300 },
} as const;

export const UpdateAccountInputSchema = z
  .object({
    name: DisplayNameSchema,
  })
  .strict();

export const ChangePasswordInputSchema = z
  .object({
    currentPassword: z.string().min(1).max(128),
    newPassword: PasswordSchema,
  })
  .strict()
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: 'New password must be different from your current password',
    path: ['newPassword'],
  });

export const DeleteAccountInputSchema = z
  .object({
    password: z.string().min(1).max(128),
  })
  .strict();

export const AccountQuotaLimitsSchema = z.object({
  pdfExports: z.number().int().min(0),
  aiSummary: z.number().int().min(0),
  aiBullets: z.number().int().min(0),
});

export const AccountQuotaSummarySchema = z.object({
  monthKey: z.string().regex(/^\d{4}-\d{2}$/),
  pdfExportCount: z.number().int().min(0),
  aiSummaryCount: z.number().int().min(0),
  aiBulletsCount: z.number().int().min(0),
  limits: AccountQuotaLimitsSchema,
});

export const AccountQuotaSummaryResponseSchema = z.object({
  user: UserProfileSchema,
  quota: AccountQuotaSummarySchema,
});

export const UpdateAccountResponseSchema = z.object({
  user: UserProfileSchema,
});

export const ChangePasswordResponseSchema = z.object({
  user: UserProfileSchema,
  passwordUpdated: z.literal(true),
});

export const LogoutAllResponseSchema = z.object({
  loggedOut: z.literal(true),
  revokedAllSessions: z.literal(true),
});

export const DeleteAccountResponseSchema = z.object({
  deleted: z.literal(true),
  userId: z.string().min(1),
  deletedCvsCount: z.number().int().min(0),
  deletedQuotasCount: z.number().int().min(0),
  deletedPhotoFilesCount: z.number().int().min(0),
});

export type UpdateAccountInput = z.infer<typeof UpdateAccountInputSchema>;
export type ChangePasswordInput = z.infer<typeof ChangePasswordInputSchema>;
export type DeleteAccountInput = z.infer<typeof DeleteAccountInputSchema>;
export type AccountQuotaLimits = z.infer<typeof AccountQuotaLimitsSchema>;
export type AccountQuotaSummary = z.infer<typeof AccountQuotaSummarySchema>;
export type AccountQuotaSummaryResponse = z.infer<typeof AccountQuotaSummaryResponseSchema>;
export type UpdateAccountResponse = z.infer<typeof UpdateAccountResponseSchema>;
export type ChangePasswordResponse = z.infer<typeof ChangePasswordResponseSchema>;
export type LogoutAllResponse = z.infer<typeof LogoutAllResponseSchema>;
export type DeleteAccountResponse = z.infer<typeof DeleteAccountResponseSchema>;
