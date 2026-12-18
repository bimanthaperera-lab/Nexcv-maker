import { z } from 'zod';
import { UserPlanSchema, UserProfileSchema, UserRoleSchema } from './auth.js';

export const AdminUserStatusFilterSchema = z.enum(['all', 'active', 'suspended']);

export const AdminUserIdParamSchema = z.object({
  id: z.string().trim().min(1).max(64),
});

export const AdminUserQuotaSnapshotSchema = z.object({
  monthKey: z.string().regex(/^\d{4}-\d{2}$/),
  pdfExportCount: z.number().int().min(0),
  aiSummaryCount: z.number().int().min(0),
  aiBulletsCount: z.number().int().min(0),
});

export const AdminRecentSignupSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  email: z.string().email(),
  plan: UserPlanSchema,
  role: UserRoleSchema,
  isSuspended: z.boolean(),
  createdAt: z.string().datetime(),
});

export const AdminStatsResponseSchema = z.object({
  users: z.object({
    total: z.number().int().min(0),
    active: z.number().int().min(0),
    suspended: z.number().int().min(0),
    admins: z.number().int().min(0),
    freePlan: z.number().int().min(0),
    proPlan: z.number().int().min(0),
  }),
  cvs: z.object({
    total: z.number().int().min(0),
  }),
  templates: z.object({
    total: z.number().int().min(0),
    active: z.number().int().min(0),
    inactive: z.number().int().min(0),
  }),
  monthlyUsage: AdminUserQuotaSnapshotSchema,
  recentSignups: z.array(AdminRecentSignupSchema),
});

export const AdminUserListQuerySchema = z.object({
  search: z
    .string()
    .trim()
    .max(120)
    .transform((value) => (value.length === 0 ? undefined : value))
    .optional(),
  role: UserRoleSchema.optional(),
  plan: UserPlanSchema.optional(),
  status: AdminUserStatusFilterSchema.default('all'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const AdminUserSummarySchema = UserProfileSchema.extend({
  cvCount: z.number().int().min(0),
  currentMonthQuota: AdminUserQuotaSnapshotSchema,
});

export const AdminUpdateUserInputSchema = z
  .object({
    role: UserRoleSchema.optional(),
    plan: UserPlanSchema.optional(),
  })
  .refine((value) => value.role !== undefined || value.plan !== undefined, {
    message: 'At least one of role or plan must be provided',
  });

export const AdminSuspendUserInputSchema = z.object({
  suspended: z.boolean(),
});

export const AdminRevokeSessionsResponseSchema = z.object({
  userId: z.string().min(1),
  revoked: z.literal(true),
  tokenVersion: z.number().int().min(1),
});

export const AdminResetQuotaResponseSchema = z.object({
  userId: z.string().min(1),
  quota: AdminUserQuotaSnapshotSchema,
});

export const AdminDeleteUserResponseSchema = z.object({
  deleted: z.literal(true),
  userId: z.string().min(1),
  deletedCvsCount: z.number().int().min(0),
  deletedQuotasCount: z.number().int().min(0),
});

export type AdminUserStatusFilter = z.infer<typeof AdminUserStatusFilterSchema>;
export type AdminUserIdParam = z.infer<typeof AdminUserIdParamSchema>;
export type AdminUserQuotaSnapshot = z.infer<typeof AdminUserQuotaSnapshotSchema>;
export type AdminRecentSignup = z.infer<typeof AdminRecentSignupSchema>;
export type AdminStatsResponse = z.infer<typeof AdminStatsResponseSchema>;
export type AdminUserListQuery = z.infer<typeof AdminUserListQuerySchema>;
export type AdminUserSummary = z.infer<typeof AdminUserSummarySchema>;
export type AdminUpdateUserInput = z.infer<typeof AdminUpdateUserInputSchema>;
export type AdminSuspendUserInput = z.infer<typeof AdminSuspendUserInputSchema>;
export type AdminRevokeSessionsResponse = z.infer<typeof AdminRevokeSessionsResponseSchema>;
export type AdminResetQuotaResponse = z.infer<typeof AdminResetQuotaResponseSchema>;
export type AdminDeleteUserResponse = z.infer<typeof AdminDeleteUserResponseSchema>;
