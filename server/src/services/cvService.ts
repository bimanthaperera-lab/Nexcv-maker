import crypto from 'node:crypto';
import {
  CV_PHOTO_URL_REGEX,
  CV_SECTION_KEYS,
  createDefaultCvDesign,
  createEmptyCvContent,
  type CreateCvInput,
  type CvContent,
  type CvDesign,
  type CvDocument,
  type CvSectionKey,
  type UpdateCvInput,
} from '@nexcv/shared';

import type { CvRepository } from '../repositories/cvRepository.js';
import { AppError } from '../utils/appError.js';
import { deleteUnreferencedOwnedUploadFiles } from '../utils/uploadCleanup.js';
import {
  extractCanonicalPhotoFilename,
  isPhotoFilenameOwnedBy,
} from '../utils/uploadPathSafety.js';

const MAX_TITLE_LENGTH = 160;
const COPY_SUFFIX = ' (Copy)';

function hasControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) {
      return true;
    }
  }
  return false;
}

function isValidExternalHttpUrl(value: string): boolean {
  if (hasControlChar(value)) {
    return false;
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function assertValidOwnedCvPhotoUrl(
  userId: string,
  photoUrl: string | undefined,
): void {
  if (photoUrl === undefined) {
    return;
  }

  const trimmed = photoUrl.trim();
  if (trimmed.length === 0) {
    return;
  }

  if (CV_PHOTO_URL_REGEX.test(trimmed)) {
    const filename = extractCanonicalPhotoFilename(trimmed);
    if (!filename) {
      throw new AppError(400, 'BAD_REQUEST', 'Invalid photo URL.');
    }

    if (!isPhotoFilenameOwnedBy(filename, userId)) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'You do not have permission to use this photo.',
      );
    }
    return;
  }

  if (isValidExternalHttpUrl(trimmed)) {
    return;
  }

  throw new AppError(400, 'BAD_REQUEST', 'Invalid photo URL.');
}

function getSafeErrorCode(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    return String((error as { code?: unknown }).code);
  }
  return 'UNKNOWN';
}

function normalizeSectionOrder(order: CvSectionKey[]): CvSectionKey[] {
  const seen = new Set<CvSectionKey>(['personal']);
  const result: CvSectionKey[] = ['personal'];
  for (const key of order) {
    if (!seen.has(key)) {
      seen.add(key);
      result.push(key);
    }
  }
  for (const key of CV_SECTION_KEYS) {
    if (!seen.has(key)) {
      seen.add(key);
      result.push(key);
    }
  }
  return result;
}

function normalizeDesign(base: CvDesign, patch?: Partial<CvDesign>): CvDesign {
  const merged: CvDesign = {
    ...base,
    ...(patch ?? {}),
  };
  return {
    ...merged,
    sectionOrder: normalizeSectionOrder(merged.sectionOrder),
    hiddenSections: Array.from(
      new Set(merged.hiddenSections.filter((key) => key !== 'personal')),
    ),
  };
}

function cloneContentWithFreshIds(content: CvContent): CvContent {
  const cloned = structuredClone(content);
  return {
    ...cloned,
    experience: cloned.experience.map((item) => ({ ...item, id: crypto.randomUUID() })),
    education: cloned.education.map((item) => ({ ...item, id: crypto.randomUUID() })),
    skills: cloned.skills.map((item) => ({ ...item, id: crypto.randomUUID() })),
    projects: cloned.projects.map((item) => ({ ...item, id: crypto.randomUUID() })),
    certifications: cloned.certifications.map((item) => ({ ...item, id: crypto.randomUUID() })),
    languages: cloned.languages.map((item) => ({ ...item, id: crypto.randomUUID() })),
    references: cloned.references.map((item) => ({ ...item, id: crypto.randomUUID() })),
  };
}

function buildCopyTitle(originalTitle: string): string {
  const trimmed = originalTitle.trim() || 'Untitled Resume';
  const maxBaseLength = MAX_TITLE_LENGTH - COPY_SUFFIX.length;
  const base =
    trimmed.length > maxBaseLength ? trimmed.slice(0, maxBaseLength).trimEnd() : trimmed;
  return `${base}${COPY_SUFFIX}`;
}

export class CvService {
  constructor(
    private readonly cvRepo: CvRepository,
    private readonly uploadDir?: string,
  ) {}

  async listUserCvs(userId: string): Promise<CvDocument[]> {
    return this.cvRepo.listByUser(userId);
  }

  async createCv(userId: string, input: CreateCvInput): Promise<CvDocument> {
    assertValidOwnedCvPhotoUrl(userId, input.content?.personal?.photoUrl);

    const design = normalizeDesign(createDefaultCvDesign(), input.design);
    const content = input.content
      ? {
          ...createEmptyCvContent(),
          ...input.content,
          personal: {
            ...createEmptyCvContent().personal,
            ...input.content.personal,
          },
        }
      : createEmptyCvContent();

    return this.cvRepo.create({
      userId,
      title: input.title.trim(),
      templateSlug: input.templateSlug ?? null,
      design,
      content,
    });
  }

  async getUserCvById(userId: string, cvId: string): Promise<CvDocument> {
    this.assertValidId(cvId);
    const cv = await this.cvRepo.findByIdForUser(cvId, userId);
    if (!cv) {
      throw new AppError(404, 'NOT_FOUND', 'Resume not found');
    }
    return cv;
  }

  async updateUserCv(
    userId: string,
    cvId: string,
    input: UpdateCvInput,
  ): Promise<CvDocument> {
    this.assertValidId(cvId);
    const existing = await this.cvRepo.findByIdForUser(cvId, userId);
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Resume not found');
    }

    assertValidOwnedCvPhotoUrl(userId, input.content?.personal?.photoUrl);
    const previousPhotoUrl = existing.content.personal.photoUrl;

    const nextDesign = input.design
      ? normalizeDesign(existing.design, input.design)
      : undefined;

    const nextContent = input.content
      ? {
          ...existing.content,
          ...input.content,
          personal: input.content.personal
            ? { ...existing.content.personal, ...input.content.personal }
            : existing.content.personal,
        }
      : undefined;

    const updated = await this.cvRepo.updateForUser(cvId, userId, {
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.templateSlug !== undefined ? { templateSlug: input.templateSlug } : {}),
      ...(nextDesign !== undefined ? { design: nextDesign } : {}),
      ...(nextContent !== undefined ? { content: nextContent } : {}),
      ...(input.isPublic !== undefined ? { isPublic: input.isPublic } : {}),
    });

    if (!updated) {
      throw new AppError(404, 'NOT_FOUND', 'Resume not found');
    }

    if (
      previousPhotoUrl &&
      updated.content.personal.photoUrl !== previousPhotoUrl
    ) {
      await this.cleanupUnreferencedPhotoAfterCommit(userId, previousPhotoUrl);
    }

    return updated;
  }

  async deleteUserCv(userId: string, cvId: string): Promise<void> {
    this.assertValidId(cvId);
    const existing = await this.cvRepo.findByIdForUser(cvId, userId);
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Resume not found');
    }

    const deleted = await this.cvRepo.deleteForUser(cvId, userId);
    if (!deleted) {
      throw new AppError(404, 'NOT_FOUND', 'Resume not found');
    }

    if (existing.content.personal.photoUrl) {
      await this.cleanupUnreferencedPhotoAfterCommit(
        userId,
        existing.content.personal.photoUrl,
      );
    }
  }

  async duplicateUserCv(userId: string, cvId: string): Promise<CvDocument> {
    const source = await this.getUserCvById(userId, cvId);
    assertValidOwnedCvPhotoUrl(userId, source.content.personal.photoUrl);
    return this.cvRepo.create({
      userId,
      title: buildCopyTitle(source.title),
      templateSlug: source.templateSlug,
      design: structuredClone(source.design),
      content: cloneContentWithFreshIds(source.content),
    });
  }

  private assertValidId(id: string): void {
    if (!this.cvRepo.isValidId(id)) {
      throw new AppError(400, 'BAD_REQUEST', 'Invalid resume identifier');
    }
  }

  private async cleanupUnreferencedPhotoAfterCommit(
    userId: string,
    photoUrl: string,
  ): Promise<void> {
    if (!this.uploadDir) {
      return;
    }

    try {
      await deleteUnreferencedOwnedUploadFiles(
        this.uploadDir,
        userId,
        [photoUrl],
        this.cvRepo,
      );
    } catch (error) {
      console.warn('[cvService] Post-commit photo cleanup failed', {
        code: getSafeErrorCode(error),
      });
    }
  }
}
