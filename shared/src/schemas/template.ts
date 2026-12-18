import { z } from 'zod';
import { FONT_FAMILIES } from '../constants/cv.js';

const HexColorSchema = z
  .string()
  .regex(/^#[0-9A-Fa-f]{6}$/, 'Must be a valid 6-digit hex color');

export const TemplateCategorySchema = z.enum([
  'ats',
  'modern',
  'tech',
  'executive',
]);

export const TemplateTierSchema = z.enum(['free', 'pro']);
export const AdminTemplateStatusFilterSchema = z.enum(['all', 'active', 'inactive']);

export const ListAdminTemplatesQuerySchema = z.object({
  category: TemplateCategorySchema.optional(),
  tier: TemplateTierSchema.optional(),
  status: AdminTemplateStatusFilterSchema.default('all'),
});

export const TemplateDefaultDesignSchema = z.object({
  accentColor: HexColorSchema.default('#2563EB'),
  fontFamily: z.enum(FONT_FAMILIES).default('Inter'),
  fontScale: z.number().min(0.8).max(1.3).default(1),
  lineHeight: z.number().min(1.1).max(2.0).default(1.45),
  sectionGap: z.number().min(4).max(40).default(16),
});

export const TemplateMetadataSchema = z.object({
  id: z.string().min(1),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .regex(/^[a-z0-9-]+$/, 'Slug must contain lowercase letters, numbers, and hyphens only'),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500),
  category: TemplateCategorySchema,
  tier: TemplateTierSchema,
  version: z.string().trim().min(1).max(32),
  previewImageUrl: z.string().url().nullable(),
  tags: z.array(z.string().trim().min(1).max(40)).max(15),
  defaultDesign: TemplateDefaultDesignSchema,
  isActive: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const TemplateBundleSchema = TemplateMetadataSchema.extend({
  html: z.string().min(1),
  css: z.string(),
});

export const TemplateSlugParamSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .regex(/^[a-z0-9-]+$/, 'Slug must contain lowercase letters, numbers, and hyphens only'),
});

export const CreateTemplateInputSchema = z.object({
  slug: TemplateSlugParamSchema.shape.slug,
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).default(''),
  category: TemplateCategorySchema.default('ats'),
  tier: TemplateTierSchema.default('free'),
  version: z.string().trim().min(1).max(32).default('1.0.0'),
  previewImageUrl: z.string().url().nullable().optional().default(null),
  tags: z.array(z.string().trim().min(1).max(40)).max(15).default(() => []),
  defaultDesign: TemplateDefaultDesignSchema.optional(),
  html: z.string().min(1).max(200_000),
  css: z.string().max(100_000).default(''),
  isActive: z.boolean().optional().default(true),
});

export const UpdateTemplateInputSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(500).optional(),
  category: TemplateCategorySchema.optional(),
  tier: TemplateTierSchema.optional(),
  version: z.string().trim().min(1).max(32).optional(),
  previewImageUrl: z.string().url().nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(15).optional(),
  defaultDesign: TemplateDefaultDesignSchema.partial().optional(),
  html: z.string().min(1).max(200_000).optional(),
  css: z.string().max(100_000).optional(),
  isActive: z.boolean().optional(),
});

export type TemplateCategory = z.infer<typeof TemplateCategorySchema>;
export type TemplateTier = z.infer<typeof TemplateTierSchema>;
export type AdminTemplateStatusFilter = z.infer<typeof AdminTemplateStatusFilterSchema>;
export type ListAdminTemplatesQuery = z.infer<typeof ListAdminTemplatesQuerySchema>;
export type TemplateDefaultDesign = z.infer<typeof TemplateDefaultDesignSchema>;
export type TemplateMetadata = z.infer<typeof TemplateMetadataSchema>;
export type TemplateBundle = z.infer<typeof TemplateBundleSchema>;
export type CreateTemplateInput = z.infer<typeof CreateTemplateInputSchema>;
export type UpdateTemplateInput = z.infer<typeof UpdateTemplateInputSchema>;
