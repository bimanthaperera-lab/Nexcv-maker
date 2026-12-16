import type {
  CreateTemplateInput,
  CvDocument,
  TemplateBundle,
  TemplateMetadata,
  UpdateTemplateInput,
} from '@nexcv/shared';
import mongoose from 'mongoose';

import type {
  CreateCvRecordInput,
  CvRepository,
  UpdateCvRecordInput,
} from '../../src/repositories/cvRepository.js';
import type {
  ListTemplatesFilter,
  TemplateRepository,
} from '../../src/repositories/templateRepository.js';
import type {
  CreateUserRecordInput,
  StoredUserRecord,
  UserRepository,
} from '../../src/repositories/userRepository.js';

export class InMemoryUserRepository implements UserRepository {
  private readonly users = new Map<string, StoredUserRecord>();

  async findByEmail(email: string): Promise<StoredUserRecord | null> {
    const normalized = email.toLowerCase();
    for (const user of this.users.values()) {
      if (user.email === normalized) {
        return { ...user };
      }
    }
    return null;
  }

  async findById(id: string): Promise<StoredUserRecord | null> {
    const user = this.users.get(id);
    return user ? { ...user } : null;
  }

  async create(input: CreateUserRecordInput): Promise<StoredUserRecord> {
    const now = new Date().toISOString();
    const record: StoredUserRecord = {
      id: new mongoose.Types.ObjectId().toHexString(),
      name: input.name,
      email: input.email.toLowerCase(),
      passwordHash: input.passwordHash,
      plan: input.plan,
      role: input.role,
      tokenVersion: 0,
      avatarUrl: null,
      createdAt: now,
      updatedAt: now,
    };
    this.users.set(record.id, record);
    return { ...record };
  }

  async incrementTokenVersion(id: string): Promise<number | null> {
    const existing = this.users.get(id);
    if (!existing) return null;
    existing.tokenVersion += 1;
    existing.updatedAt = new Date().toISOString();
    return existing.tokenVersion;
  }

  async rotateTokenVersionIfMatches(
    id: string,
    expectedVersion: number,
  ): Promise<StoredUserRecord | null> {
    const existing = this.users.get(id);
    if (!existing || existing.tokenVersion !== expectedVersion) {
      return null;
    }
    existing.tokenVersion += 1;
    existing.updatedAt = new Date().toISOString();
    return { ...existing };
  }

  promoteToAdmin(id: string): void {
    const existing = this.users.get(id);
    if (existing) {
      existing.role = 'admin';
    }
  }
}

export class InMemoryTemplateRepository implements TemplateRepository {
  private readonly templates = new Map<string, TemplateBundle>();

  async listMetadata(filter: ListTemplatesFilter = {}): Promise<TemplateMetadata[]> {
    const results: TemplateMetadata[] = [];
    for (const tpl of this.templates.values()) {
      if (!filter.includeInactive && !tpl.isActive) continue;
      if (filter.category && tpl.category !== filter.category) continue;
      if (filter.tier && tpl.tier !== filter.tier) continue;
      const { html: _html, css: _css, ...meta } = tpl;
      void _html;
      void _css;
      results.push(structuredClone(meta));
    }
    return results.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async findBySlug(slug: string, includeInactive = false): Promise<TemplateBundle | null> {
    const found = this.templates.get(slug.toLowerCase());
    if (!found) return null;
    if (!includeInactive && !found.isActive) return null;
    return structuredClone(found);
  }

  async create(input: CreateTemplateInput): Promise<TemplateBundle> {
    const now = new Date().toISOString();
    const bundle: TemplateBundle = {
      id: new mongoose.Types.ObjectId().toHexString(),
      slug: input.slug.toLowerCase(),
      name: input.name,
      description: input.description,
      category: input.category,
      tier: input.tier,
      version: input.version,
      previewImageUrl: input.previewImageUrl ?? null,
      tags: [...input.tags],
      defaultDesign: {
        accentColor: input.defaultDesign?.accentColor ?? '#2563EB',
        fontFamily: input.defaultDesign?.fontFamily ?? 'Inter',
        fontScale: input.defaultDesign?.fontScale ?? 1,
        lineHeight: input.defaultDesign?.lineHeight ?? 1.45,
        sectionGap: input.defaultDesign?.sectionGap ?? 16,
      },
      html: input.html,
      css: input.css,
      isActive: input.isActive,
      createdAt: now,
      updatedAt: now,
    };
    this.templates.set(bundle.slug, bundle);
    return structuredClone(bundle);
  }

  async updateBySlug(
    slug: string,
    input: UpdateTemplateInput,
  ): Promise<TemplateBundle | null> {
    const existing = this.templates.get(slug.toLowerCase());
    if (!existing) return null;
    const updated: TemplateBundle = {
      ...existing,
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.tier !== undefined ? { tier: input.tier } : {}),
      ...(input.version !== undefined ? { version: input.version } : {}),
      ...(input.previewImageUrl !== undefined
        ? { previewImageUrl: input.previewImageUrl }
        : {}),
      ...(input.tags !== undefined ? { tags: [...input.tags] } : {}),
      ...(input.html !== undefined ? { html: input.html } : {}),
      ...(input.css !== undefined ? { css: input.css } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      defaultDesign: {
        ...existing.defaultDesign,
        ...(input.defaultDesign ?? {}),
      },
      updatedAt: new Date().toISOString(),
    };
    this.templates.set(existing.slug, updated);
    return structuredClone(updated);
  }

  async deleteBySlug(slug: string): Promise<boolean> {
    return this.templates.delete(slug.toLowerCase());
  }
}

export class InMemoryCvRepository implements CvRepository {
  private readonly cvs = new Map<string, CvDocument>();

  isValidId(id: string): boolean {
    return mongoose.isValidObjectId(id);
  }

  async listByUser(userId: string): Promise<CvDocument[]> {
    const results: CvDocument[] = [];
    for (const cv of this.cvs.values()) {
      if (cv.userId === userId) {
        results.push(structuredClone(cv));
      }
    }
    return results.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async findByIdForUser(id: string, userId: string): Promise<CvDocument | null> {
    const found = this.cvs.get(id);
    if (!found || found.userId !== userId) return null;
    return structuredClone(found);
  }

  async create(input: CreateCvRecordInput): Promise<CvDocument> {
    const now = new Date().toISOString();
    const doc: CvDocument = {
      id: new mongoose.Types.ObjectId().toHexString(),
      userId: input.userId,
      title: input.title,
      templateSlug: input.templateSlug,
      design: structuredClone(input.design),
      content: structuredClone(input.content),
      isPublic: false,
      shareSlug: null,
      createdAt: now,
      updatedAt: now,
    };
    this.cvs.set(doc.id, doc);
    return structuredClone(doc);
  }

  async updateForUser(
    id: string,
    userId: string,
    input: UpdateCvRecordInput,
  ): Promise<CvDocument | null> {
    const existing = this.cvs.get(id);
    if (!existing || existing.userId !== userId) return null;
    const updated: CvDocument = {
      ...existing,
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.templateSlug !== undefined ? { templateSlug: input.templateSlug } : {}),
      ...(input.design !== undefined ? { design: structuredClone(input.design) } : {}),
      ...(input.content !== undefined ? { content: structuredClone(input.content) } : {}),
      ...(input.isPublic !== undefined ? { isPublic: input.isPublic } : {}),
      updatedAt: new Date().toISOString(),
    };
    this.cvs.set(id, updated);
    return structuredClone(updated);
  }

  async deleteForUser(id: string, userId: string): Promise<boolean> {
    const existing = this.cvs.get(id);
    if (!existing || existing.userId !== userId) return false;
    return this.cvs.delete(id);
  }
}
