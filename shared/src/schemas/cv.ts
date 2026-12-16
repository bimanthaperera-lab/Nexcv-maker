import { z } from 'zod';
import { CV_SECTION_KEYS, FONT_FAMILIES } from '../constants/cv.js';

const HexColorSchema = z
  .string()
  .regex(/^#[0-9A-Fa-f]{6}$/, 'Must be a valid 6-digit hex color');

export const CvSectionKeySchema = z.enum(CV_SECTION_KEYS);

export const CvDesignSchema = z.object({
  accentColor: HexColorSchema.default('#2563EB'),
  fontFamily: z.enum(FONT_FAMILIES).default('Inter'),
  fontScale: z.number().min(0.8).max(1.3).default(1),
  lineHeight: z.number().min(1.1).max(2.0).default(1.45),
  sectionGap: z.number().min(4).max(40).default(16),
  sectionOrder: z.array(CvSectionKeySchema).min(1).default(() => [...CV_SECTION_KEYS]),
  hiddenSections: z.array(CvSectionKeySchema).default(() => []),
});

export const PersonalInfoSchema = z.object({
  fullName: z.string().trim().max(120).default(''),
  headline: z.string().trim().max(160).default(''),
  email: z.string().trim().max(255).default(''),
  phone: z.string().trim().max(40).default(''),
  location: z.string().trim().max(120).default(''),
  website: z.string().trim().max(300).default(''),
  linkedin: z.string().trim().max(300).default(''),
  github: z.string().trim().max(300).default(''),
  photoUrl: z.string().trim().max(500).default(''),
});

export const ExperienceItemSchema = z.object({
  id: z.string().min(1),
  company: z.string().trim().max(120).default(''),
  role: z.string().trim().max(120).default(''),
  location: z.string().trim().max(120).default(''),
  startDate: z.string().trim().max(40).default(''),
  endDate: z.string().trim().max(40).default(''),
  current: z.boolean().default(false),
  summary: z.string().max(4000).default(''),
  highlights: z.array(z.string().max(1000)).max(20).default(() => []),
});

export const EducationItemSchema = z.object({
  id: z.string().min(1),
  institution: z.string().trim().max(160).default(''),
  degree: z.string().trim().max(160).default(''),
  fieldOfStudy: z.string().trim().max(160).default(''),
  location: z.string().trim().max(120).default(''),
  startDate: z.string().trim().max(40).default(''),
  endDate: z.string().trim().max(40).default(''),
  gpa: z.string().trim().max(32).default(''),
  highlights: z.array(z.string().max(1000)).max(15).default(() => []),
});

export const SkillGroupSchema = z.object({
  id: z.string().min(1),
  category: z.string().trim().max(80).default(''),
  items: z.array(z.string().trim().min(1).max(80)).max(50).default(() => []),
});

export const ProjectItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().max(120).default(''),
  role: z.string().trim().max(120).default(''),
  url: z.string().trim().max(300).default(''),
  startDate: z.string().trim().max(40).default(''),
  endDate: z.string().trim().max(40).default(''),
  description: z.string().max(3000).default(''),
  technologies: z.array(z.string().trim().min(1).max(60)).max(25).default(() => []),
  highlights: z.array(z.string().max(1000)).max(15).default(() => []),
});

export const CertificationItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().max(160).default(''),
  issuer: z.string().trim().max(160).default(''),
  issueDate: z.string().trim().max(40).default(''),
  expiryDate: z.string().trim().max(40).default(''),
  credentialId: z.string().trim().max(120).default(''),
  url: z.string().trim().max(300).default(''),
});

export const LanguageItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().max(80).default(''),
  proficiency: z.string().trim().max(60).default(''),
});

export const ReferenceItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().max(120).default(''),
  title: z.string().trim().max(120).default(''),
  company: z.string().trim().max(120).default(''),
  email: z.string().trim().max(255).default(''),
  phone: z.string().trim().max(40).default(''),
  relationship: z.string().trim().max(120).default(''),
});

export const CvContentSchema = z.object({
  personal: PersonalInfoSchema,
  summary: z.string().max(5000).default(''),
  experience: z.array(ExperienceItemSchema).max(30).default(() => []),
  education: z.array(EducationItemSchema).max(20).default(() => []),
  skills: z.array(SkillGroupSchema).max(20).default(() => []),
  projects: z.array(ProjectItemSchema).max(25).default(() => []),
  certifications: z.array(CertificationItemSchema).max(30).default(() => []),
  languages: z.array(LanguageItemSchema).max(20).default(() => []),
  references: z.array(ReferenceItemSchema).max(15).default(() => []),
});

export const CvRenderInputSchema = z.object({
  title: z.string().trim().min(1).max(160),
  design: CvDesignSchema,
  content: CvContentSchema,
});

export const CvDocumentSchema = z.object({
  id: z.string().min(1),
  userId: z.string().min(1),
  title: z.string().trim().min(1).max(160),
  templateSlug: z.string().trim().min(1).max(100).nullable().default(null),
  design: CvDesignSchema,
  content: CvContentSchema,
  isPublic: z.boolean(),
  shareSlug: z.string().trim().min(1).max(120).nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const CreateCvInputSchema = z.object({
  title: z.string().trim().min(1).max(160),
  templateSlug: z.string().trim().min(1).max(100).nullable().optional().default(null),
  design: CvDesignSchema.partial().optional(),
  content: CvContentSchema.optional(),
});

export const UpdateCvInputSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  templateSlug: z.string().trim().min(1).max(100).nullable().optional(),
  design: CvDesignSchema.partial().optional(),
  content: CvContentSchema.extend({
    personal: PersonalInfoSchema.partial(),
  })
    .partial()
    .optional(),
  isPublic: z.boolean().optional(),
});

export type CvSectionKey = z.infer<typeof CvSectionKeySchema>;
export type CvDesign = z.infer<typeof CvDesignSchema>;
export type PersonalInfo = z.infer<typeof PersonalInfoSchema>;
export type ExperienceItem = z.infer<typeof ExperienceItemSchema>;
export type EducationItem = z.infer<typeof EducationItemSchema>;
export type SkillGroup = z.infer<typeof SkillGroupSchema>;
export type ProjectItem = z.infer<typeof ProjectItemSchema>;
export type CertificationItem = z.infer<typeof CertificationItemSchema>;
export type LanguageItem = z.infer<typeof LanguageItemSchema>;
export type ReferenceItem = z.infer<typeof ReferenceItemSchema>;
export type CvContent = z.infer<typeof CvContentSchema>;
export type CvRenderInput = z.infer<typeof CvRenderInputSchema>;
export type CvDocument = z.infer<typeof CvDocumentSchema>;
export type CreateCvInput = z.infer<typeof CreateCvInputSchema>;
export type UpdateCvInput = z.infer<typeof UpdateCvInputSchema>;

export function createDefaultCvDesign(): CvDesign {
  return {
    accentColor: '#2563EB',
    fontFamily: 'Inter',
    fontScale: 1,
    lineHeight: 1.45,
    sectionGap: 16,
    sectionOrder: [...CV_SECTION_KEYS],
    hiddenSections: [],
  };
}

export function createEmptyCvContent(): CvContent {
  return {
    personal: {
      fullName: '',
      headline: '',
      email: '',
      phone: '',
      location: '',
      website: '',
      linkedin: '',
      github: '',
      photoUrl: '',
    },
    summary: '',
    experience: [],
    education: [],
    skills: [],
    projects: [],
    certifications: [],
    languages: [],
    references: [],
  };
}
