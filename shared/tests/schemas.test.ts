import { describe, expect, it } from 'vitest';
import {
  CV_SECTION_KEYS,
  CreateCvInputSchema,
  CvContentSchema,
  CvDesignSchema,
  CvDocumentSchema,
  CvRenderInputSchema,
  ERROR_CODES,
  FONT_FAMILIES,
  ForgotPasswordInputSchema,
  LoginInputSchema,
  RegisterInputSchema,
  ResetPasswordInputSchema,
  TemplateBundleSchema,
  TemplateCategorySchema,
  TemplateMetadataSchema,
  TemplateTierSchema,
  UpdateCvInputSchema,
  UserProfileSchema,
  createDefaultCvDesign,
  createEmptyCvContent,
} from '../src/index.js';

describe('shared constants', () => {
  it('exposes locked CV section keys, font families, and error codes', () => {
    expect(CV_SECTION_KEYS).toEqual([
      'personal',
      'summary',
      'experience',
      'education',
      'skills',
      'projects',
      'certifications',
      'languages',
      'references',
    ]);
    expect(FONT_FAMILIES).toContain('Inter');
    expect(FONT_FAMILIES).toContain('JetBrains Mono');
    expect(ERROR_CODES).toContain('VALIDATION_ERROR');
    expect(ERROR_CODES).toContain('QUOTA_EXCEEDED');
  });
});

describe('auth schemas', () => {
  it('normalizes email and validates register input', () => {
    const parsed = RegisterInputSchema.parse({
      name: '  Ada Lovelace  ',
      email: '  ADA@Example.COM ',
      password: 'SecurePassword123',
    });
    expect(parsed).toEqual({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      password: 'SecurePassword123',
    });
  });

  it('rejects short passwords on registration and reset', () => {
    expect(
      RegisterInputSchema.safeParse({
        name: 'Ada',
        email: 'ada@example.com',
        password: 'short',
      }).success,
    ).toBe(false);

    expect(
      ResetPasswordInputSchema.safeParse({
        token: 'abc-token',
        password: '123',
      }).success,
    ).toBe(false);
  });

  it('validates login, forgot password, and user profile schemas', () => {
    expect(
      LoginInputSchema.parse({
        email: 'User@Test.io',
        password: 'secret',
      }).email,
    ).toBe('user@test.io');

    expect(
      ForgotPasswordInputSchema.parse({ email: 'USER@TEST.IO' }).email,
    ).toBe('user@test.io');

    const profile = UserProfileSchema.parse({
      id: 'usr_123',
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      plan: 'pro',
      role: 'user',
      avatarUrl: null,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
    });
    expect(profile.plan).toBe('pro');
  });
});

describe('template schemas', () => {
  const validMetadata = {
    id: 'tpl_1',
    slug: 'modern-minimal',
    name: 'Modern Minimal',
    description: 'Clean single-column ATS-friendly template',
    category: 'ats' as const,
    tier: 'free' as const,
    version: '1.0.0',
    previewImageUrl: 'https://cdn.example.com/previews/modern-minimal.png',
    tags: ['ats', 'clean'],
    defaultDesign: {
      accentColor: '#2563EB',
      fontFamily: 'Inter' as const,
      fontScale: 1,
      lineHeight: 1.45,
      sectionGap: 16,
    },
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  it('validates template category, tier, metadata, and bundle', () => {
    expect(TemplateCategorySchema.parse('tech')).toBe('tech');
    expect(TemplateTierSchema.parse('pro')).toBe('pro');
    expect(TemplateMetadataSchema.parse(validMetadata).slug).toBe('modern-minimal');

    const bundle = TemplateBundleSchema.parse({
      ...validMetadata,
      html: '<main>{{personal.fullName}}</main>',
      css: 'main { color: var(--cv-accent); }',
    });
    expect(bundle.html).toContain('personal.fullName');
  });

  it('rejects invalid template slug and invalid hex accentColor', () => {
    expect(
      TemplateMetadataSchema.safeParse({
        ...validMetadata,
        slug: 'Bad Slug!',
      }).success,
    ).toBe(false);

    expect(
      TemplateMetadataSchema.safeParse({
        ...validMetadata,
        defaultDesign: {
          ...validMetadata.defaultDesign,
          accentColor: 'blue',
        },
      }).success,
    ).toBe(false);
  });
});

describe('CV schemas and factory helpers', () => {
  it('produces valid default design and empty content via helpers', () => {
    const design = createDefaultCvDesign();
    const content = createEmptyCvContent();

    expect(CvDesignSchema.parse(design)).toEqual(design);
    expect(CvContentSchema.parse(content)).toEqual(content);
    expect(design.sectionOrder).toEqual([...CV_SECTION_KEYS]);
    expect(design.hiddenSections).toEqual([]);
  });

  it('validates CvRenderInput, CvDocument, CreateCvInput, and UpdateCvInput', () => {
    const design = createDefaultCvDesign();
    const content = createEmptyCvContent();
    content.personal.fullName = 'Grace Hopper';

    const renderInput = CvRenderInputSchema.parse({
      title: 'Principal Engineer CV',
      design,
      content,
    });
    expect(renderInput.content.personal.fullName).toBe('Grace Hopper');

    const created = CreateCvInputSchema.parse({
      title: 'My Resume',
      templateSlug: 'modern-minimal',
    });
    expect(created.templateSlug).toBe('modern-minimal');

    const updated = UpdateCvInputSchema.parse({
      title: 'Updated Resume',
      design: { accentColor: '#10B981' },
      isPublic: true,
    });
    expect(updated.design?.accentColor).toBe('#10B981');

    const doc = CvDocumentSchema.parse({
      id: 'cv_1',
      userId: 'usr_1',
      title: 'Principal Engineer CV',
      templateSlug: 'modern-minimal',
      design,
      content,
      isPublic: false,
      shareSlug: null,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });
    expect(doc.shareSlug).toBeNull();
  });

  it('rejects out-of-range design metrics and invalid colors', () => {
    const base = createDefaultCvDesign();

    expect(
      CvDesignSchema.safeParse({ ...base, accentColor: '#12345' }).success,
    ).toBe(false);
    expect(
      CvDesignSchema.safeParse({ ...base, fontScale: 2.5 }).success,
    ).toBe(false);
    expect(
      CvDesignSchema.safeParse({ ...base, lineHeight: 0.5 }).success,
    ).toBe(false);
    expect(
      CvDesignSchema.safeParse({ ...base, sectionGap: 100 }).success,
    ).toBe(false);
  });
});
