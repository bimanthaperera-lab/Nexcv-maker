import { describe, expect, it } from 'vitest';
import {
  AccountQuotaLimitsSchema,
  AccountQuotaSummaryResponseSchema,
  AccountQuotaSummarySchema,
  CV_SECTION_KEYS,
  ChangePasswordInputSchema,
  ChangePasswordResponseSchema,
  CreateCvInputSchema,
  CvContentSchema,
  CvDesignSchema,
  CvDocumentSchema,
  CvRenderInputSchema,
  DeleteAccountInputSchema,
  DeleteAccountResponseSchema,
  DisplayNameSchema,
  ERROR_CODES,
  FONT_FAMILIES,
  ForgotPasswordInputSchema,
  LoginInputSchema,
  LogoutAllResponseSchema,
  PLAN_MONTHLY_LIMITS,
  PasswordSchema,
  RegisterInputSchema,
  ResetPasswordInputSchema,
  TemplateBundleSchema,
  TemplateCategorySchema,
  TemplateMetadataSchema,
  TemplateTierSchema,
  UpdateAccountInputSchema,
  UpdateAccountResponseSchema,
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

describe('account schemas', () => {
  const validUser = {
    id: 'usr_acc_1',
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    plan: 'free' as const,
    role: 'user' as const,
    isSuspended: false,
    avatarUrl: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
  };

  it('exposes locked PLAN_MONTHLY_LIMITS and shared auth primitives', () => {
    expect(PLAN_MONTHLY_LIMITS).toEqual({
      free: { pdfExports: 5, aiSummary: 10, aiBullets: 15 },
      pro: { pdfExports: 100, aiSummary: 200, aiBullets: 300 },
    });
    expect(DisplayNameSchema.parse('  Ada  ')).toBe('Ada');
    expect(DisplayNameSchema.safeParse(' A ').success).toBe(false);
    expect(DisplayNameSchema.safeParse('a'.repeat(101)).success).toBe(false);
    expect(PasswordSchema.safeParse('1234567').success).toBe(false);
    expect(PasswordSchema.safeParse('a'.repeat(129)).success).toBe(false);
  });

  it('validates UpdateAccountInputSchema and strictly rejects disallowed fields (TC-ACC-004)', () => {
    expect(UpdateAccountInputSchema.parse({ name: '  Grace Hopper  ' })).toEqual({ name: 'Grace Hopper' });
    for (const payload of [
      { name: 'A' },
      { name: 'a'.repeat(101) },
      { name: 'Ada', role: 'admin' },
      { name: 'Ada', plan: 'pro' },
      { name: 'Ada', isSuspended: true },
      { name: 'Ada', email: 'other@example.com' },
    ]) {
      expect(UpdateAccountInputSchema.safeParse(payload).success).toBe(false);
    }
  });

  it('validates ChangePasswordInputSchema constraints and strictness', () => {
    const valid = { currentPassword: 'OldPassword123', newPassword: 'NewPassword456' };
    expect(ChangePasswordInputSchema.parse(valid)).toEqual(valid);
    for (const input of [
      { currentPassword: '', newPassword: 'NewPassword456' },
      { currentPassword: 'OldPassword123', newPassword: '123' },
      { currentPassword: 'OldPassword123', newPassword: 'a'.repeat(129) },
      { ...valid, extra: true },
    ]) {
      expect(ChangePasswordInputSchema.safeParse(input).success).toBe(false);
    }
    const samePassword = ChangePasswordInputSchema.safeParse({ currentPassword: 'SamePassword123', newPassword: 'SamePassword123' });
    expect(samePassword.success).toBe(false);
    if (!samePassword.success) {
      expect(samePassword.error.issues[0]?.path).toEqual(['newPassword']);
      expect(samePassword.error.issues[0]?.message).toBe('New password must be different from your current password');
    }
  });

  it('validates DeleteAccountInputSchema password requirement and strictness', () => {
    expect(DeleteAccountInputSchema.parse({ password: 'ConfirmPass123' })).toEqual({ password: 'ConfirmPass123' });
    expect(DeleteAccountInputSchema.safeParse({ password: '' }).success).toBe(false);
    expect(DeleteAccountInputSchema.safeParse({ password: 'a'.repeat(129) }).success).toBe(false);
    expect(DeleteAccountInputSchema.safeParse({ password: 'ConfirmPass123', force: true }).success).toBe(false);
  });

  it('validates account response schemas and rejects malformed payloads', () => {
    const validQuota = { monthKey: '2026-04', pdfExportCount: 2, aiSummaryCount: 3, aiBulletsCount: 4, limits: PLAN_MONTHLY_LIMITS.free };
    expect(AccountQuotaLimitsSchema.parse(PLAN_MONTHLY_LIMITS.pro)).toEqual(PLAN_MONTHLY_LIMITS.pro);
    expect(AccountQuotaSummarySchema.parse(validQuota).monthKey).toBe('2026-04');
    expect(AccountQuotaSummaryResponseSchema.parse({ user: validUser, quota: validQuota }).quota.monthKey).toBe('2026-04');
    expect(AccountQuotaSummaryResponseSchema.safeParse({ user: validUser, quota: { ...validQuota, monthKey: '2026/04' } }).success).toBe(false);
    expect(AccountQuotaSummaryResponseSchema.safeParse({ user: validUser, quota: { ...validQuota, pdfExportCount: -1 } }).success).toBe(false);

    expect(UpdateAccountResponseSchema.parse({ user: validUser }).user.id).toBe('usr_acc_1');
    expect(UpdateAccountResponseSchema.safeParse({ user: { id: '' } }).success).toBe(false);

    expect(ChangePasswordResponseSchema.parse({ user: validUser, passwordUpdated: true }).passwordUpdated).toBe(true);
    expect(ChangePasswordResponseSchema.safeParse({ user: validUser, passwordUpdated: false }).success).toBe(false);

    expect(LogoutAllResponseSchema.parse({ loggedOut: true, revokedAllSessions: true })).toEqual({ loggedOut: true, revokedAllSessions: true });
    expect(LogoutAllResponseSchema.safeParse({ loggedOut: true, revokedAllSessions: false }).success).toBe(false);

    const validDelete = { deleted: true as const, userId: 'usr_acc_1', deletedCvsCount: 2, deletedQuotasCount: 1, deletedPhotoFilesCount: 1 };
    expect(DeleteAccountResponseSchema.parse(validDelete).deleted).toBe(true);
    expect(DeleteAccountResponseSchema.safeParse({ ...validDelete, deleted: false }).success).toBe(false);
    expect(DeleteAccountResponseSchema.safeParse({ ...validDelete, deletedCvsCount: -1 }).success).toBe(false);
  });
});
