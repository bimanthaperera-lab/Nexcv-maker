import type {
  AdminUserListQuery,
  CreateTemplateInput,
  CvDocument,
  TemplateBundle,
  TemplateDefaultDesign,
  TemplateMetadata,
  UpdateTemplateInput,
} from '@nexcv/shared';
import mongoose, { Types } from 'mongoose';

import type { CreateCvRecordInput, CvRepository, UpdateCvRecordInput } from '../../src/repositories/cvRepository.js';
import type { ListTemplatesFilter, TemplateRepository, TemplateStats, UpsertTemplateResult } from '../../src/repositories/templateRepository.js';
import type { UsageQuotaMonthTotals, UsageQuotaRecord, UsageQuotaRepository } from '../../src/repositories/usageQuotaRepository.js';
import type { AdminUserListResult, AdminUserStats, CreateUserRecordInput, StoredUserRecord, UpdateUserRoleAndPlanInput, UserRepository } from '../../src/repositories/userRepository.js';

const OBJECT_ID_HEX_REGEX = /^[0-9a-fA-F]{24}$/;
const DEFAULT_DESIGN: TemplateDefaultDesign = {
  accentColor: '#2563EB',
  fontFamily: 'Inter',
  fontScale: 1,
  lineHeight: 1.45,
  sectionGap: 16,
};

const nowIso = (): string => new Date().toISOString();
const nextId = (): string => new Types.ObjectId().toHexString();
const mergeDesign = (base: TemplateDefaultDesign, override?: Partial<TemplateDefaultDesign>): TemplateDefaultDesign => ({
  ...base,
  ...(override ?? {}),
});

export class InMemoryUserRepository implements UserRepository {
  private readonly users = new Map<string, StoredUserRecord>();

  isValidId(id: string): boolean {
    return Types.ObjectId.isValid(id) && OBJECT_ID_HEX_REGEX.test(id);
  }

  async findByEmail(email: string): Promise<StoredUserRecord | null> {
    const normalized = email.toLowerCase();
    for (const user of this.users.values()) {
      if (user.email === normalized) return { ...user };
    }
    return null;
  }

  async findById(id: string): Promise<StoredUserRecord | null> {
    const user = this.users.get(id);
    return user ? { ...user, passwordHash: '' } : null;
  }

  async findByIdWithPassword(id: string): Promise<StoredUserRecord | null> {
    const user = this.users.get(id);
    return user ? { ...user } : null;
  }

  async create(input: CreateUserRecordInput): Promise<StoredUserRecord> {
    const now = nowIso();
    const record: StoredUserRecord = {
      id: nextId(),
      name: input.name,
      email: input.email.toLowerCase(),
      passwordHash: input.passwordHash,
      plan: input.plan,
      role: input.role,
      isSuspended: false,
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
    existing.updatedAt = nowIso();
    return existing.tokenVersion;
  }

  async rotateTokenVersionIfMatches(id: string, expectedVersion: number): Promise<StoredUserRecord | null> {
    const existing = this.users.get(id);
    if (!existing || existing.tokenVersion !== expectedVersion || existing.isSuspended) return null;
    existing.tokenVersion += 1;
    existing.updatedAt = nowIso();
    return { ...existing };
  }

  async listAdminUsers(query: AdminUserListQuery): Promise<AdminUserListResult> {
    const needle = query.search?.trim().slice(0, 120).toLowerCase();
    const matched: StoredUserRecord[] = [];
    for (const user of this.users.values()) {
      if (query.role && user.role !== query.role) continue;
      if (query.plan && user.plan !== query.plan) continue;
      if (query.status === 'active' && user.isSuspended) continue;
      if (query.status === 'suspended' && !user.isSuspended) continue;
      if (needle && !user.name.toLowerCase().includes(needle) && !user.email.toLowerCase().includes(needle)) continue;
      matched.push({ ...user });
    }
    matched.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
    const page = Math.max(1, Math.floor(query.page || 1));
    const limit = Math.min(100, Math.max(1, Math.floor(query.limit || 20)));
    const skip = (page - 1) * limit;
    return { items: matched.slice(skip, skip + limit), totalItems: matched.length };
  }

  async countStats(): Promise<AdminUserStats> {
    const stats = { total: 0, active: 0, suspended: 0, admins: 0, freePlan: 0, proPlan: 0 };
    for (const user of this.users.values()) {
      stats.total += 1;
      if (user.isSuspended) stats.suspended += 1;
      if (user.role === 'admin') stats.admins += 1;
      if (user.plan === 'free') stats.freePlan += 1;
      if (user.plan === 'pro') stats.proPlan += 1;
    }
    stats.active = stats.total - stats.suspended;
    return stats;
  }

  async listRecentSignups(limit: number): Promise<StoredUserRecord[]> {
    const safeLimit = Math.min(100, Math.max(1, Math.floor(limit)));
    return Array.from(this.users.values())
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
      .slice(0, safeLimit)
      .map((user) => ({ ...user }));
  }

  async countActiveAdmins(): Promise<number> {
    let count = 0;
    for (const user of this.users.values()) {
      if (user.role === 'admin' && !user.isSuspended) count += 1;
    }
    return count;
  }

  async updateName(id: string, name: string): Promise<StoredUserRecord | null> {
    const existing = this.users.get(id);
    if (!existing) return null;
    existing.name = name;
    existing.updatedAt = nowIso();
    return { ...existing, passwordHash: '' };
  }

  async updatePasswordAndIncrementTokenVersion(
    id: string,
    passwordHash: string,
  ): Promise<StoredUserRecord | null> {
    const existing = this.users.get(id);
    if (!existing) return null;
    existing.passwordHash = passwordHash;
    existing.tokenVersion += 1;
    existing.updatedAt = nowIso();
    return { ...existing, passwordHash: '' };
  }

  async updateRoleAndPlan(id: string, patch: UpdateUserRoleAndPlanInput): Promise<StoredUserRecord | null> {
    const existing = this.users.get(id);
    if (!existing) return null;
    if (patch.role !== undefined) existing.role = patch.role;
    if (patch.plan !== undefined) existing.plan = patch.plan;
    existing.updatedAt = nowIso();
    return { ...existing };
  }

  async setSuspended(id: string, suspended: boolean): Promise<StoredUserRecord | null> {
    const existing = this.users.get(id);
    if (!existing) return null;
    existing.isSuspended = suspended;
    if (suspended) existing.tokenVersion += 1;
    existing.updatedAt = nowIso();
    return { ...existing };
  }

  async deleteById(id: string): Promise<boolean> {
    return this.users.delete(id);
  }

  promoteToAdmin(id: string): void {
    const existing = this.users.get(id);
    if (existing) existing.role = 'admin';
  }
}

export class InMemoryTemplateRepository implements TemplateRepository {
  private readonly templates = new Map<string, TemplateBundle>();

  async listMetadata(filter: ListTemplatesFilter = {}): Promise<TemplateMetadata[]> {
    const results: TemplateMetadata[] = [];
    for (const tpl of this.templates.values()) {
      if (filter.status === 'active' && !tpl.isActive) continue;
      if (filter.status === 'inactive' && tpl.isActive) continue;
      if (filter.status === undefined && !filter.includeInactive && !tpl.isActive) continue;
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
    return !found || (!includeInactive && !found.isActive) ? null : structuredClone(found);
  }

  async create(input: CreateTemplateInput): Promise<TemplateBundle> {
    const now = nowIso();
    const bundle: TemplateBundle = {
      id: nextId(),
      slug: input.slug.toLowerCase(),
      name: input.name,
      description: input.description,
      category: input.category,
      tier: input.tier,
      version: input.version,
      previewImageUrl: input.previewImageUrl ?? null,
      tags: [...input.tags],
      defaultDesign: mergeDesign(DEFAULT_DESIGN, input.defaultDesign),
      html: input.html,
      css: input.css,
      isActive: input.isActive,
      createdAt: now,
      updatedAt: now,
    };
    this.templates.set(bundle.slug, bundle);
    return structuredClone(bundle);
  }

  async updateBySlug(slug: string, input: UpdateTemplateInput): Promise<TemplateBundle | null> {
    const existing = this.templates.get(slug.toLowerCase());
    if (!existing) return null;
    const updated: TemplateBundle = {
      ...existing,
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.tier !== undefined ? { tier: input.tier } : {}),
      ...(input.version !== undefined ? { version: input.version } : {}),
      ...(input.previewImageUrl !== undefined ? { previewImageUrl: input.previewImageUrl } : {}),
      ...(input.tags !== undefined ? { tags: [...input.tags] } : {}),
      ...(input.html !== undefined ? { html: input.html } : {}),
      ...(input.css !== undefined ? { css: input.css } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      defaultDesign: mergeDesign(existing.defaultDesign, input.defaultDesign),
      updatedAt: nowIso(),
    };
    this.templates.set(existing.slug, updated);
    return structuredClone(updated);
  }

  async deleteBySlug(slug: string): Promise<boolean> {
    return this.templates.delete(slug.toLowerCase());
  }

  async countStats(): Promise<TemplateStats> {
    let active = 0;
    for (const tpl of this.templates.values()) {
      if (tpl.isActive) active += 1;
    }
    return { total: this.templates.size, active, inactive: this.templates.size - active };
  }

  async upsertBySlug(input: CreateTemplateInput): Promise<UpsertTemplateResult> {
    const normalizedSlug = input.slug.trim().toLowerCase();
    const existing = this.templates.get(normalizedSlug);
    if (!existing) {
      return { template: await this.create({ ...input, slug: normalizedSlug }), created: true };
    }
    const updated: TemplateBundle = {
      ...existing,
      name: input.name,
      description: input.description,
      category: input.category,
      tier: input.tier,
      version: input.version,
      previewImageUrl: input.previewImageUrl ?? null,
      tags: [...input.tags],
      defaultDesign: mergeDesign(DEFAULT_DESIGN, input.defaultDesign),
      html: input.html,
      css: input.css,
      updatedAt: nowIso(),
    };
    this.templates.set(normalizedSlug, updated);
    return { template: structuredClone(updated), created: false };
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
      if (cv.userId === userId) results.push(structuredClone(cv));
    }
    return results.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async findByIdForUser(id: string, userId: string): Promise<CvDocument | null> {
    const found = this.cvs.get(id);
    return found && found.userId === userId ? structuredClone(found) : null;
  }

  async create(input: CreateCvRecordInput): Promise<CvDocument> {
    const now = nowIso();
    const doc: CvDocument = {
      id: nextId(),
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

  async updateForUser(id: string, userId: string, input: UpdateCvRecordInput): Promise<CvDocument | null> {
    const existing = this.cvs.get(id);
    if (!existing || existing.userId !== userId) return null;
    const updated: CvDocument = {
      ...existing,
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.templateSlug !== undefined ? { templateSlug: input.templateSlug } : {}),
      ...(input.design !== undefined ? { design: structuredClone(input.design) } : {}),
      ...(input.content !== undefined ? { content: structuredClone(input.content) } : {}),
      ...(input.isPublic !== undefined ? { isPublic: input.isPublic } : {}),
      updatedAt: nowIso(),
    };
    this.cvs.set(id, updated);
    return structuredClone(updated);
  }

  async deleteForUser(id: string, userId: string): Promise<boolean> {
    const existing = this.cvs.get(id);
    return existing && existing.userId === userId ? this.cvs.delete(id) : false;
  }

  async countTotal(): Promise<number> {
    return this.cvs.size;
  }

  async countByUserIds(userIds: string[]): Promise<Record<string, number>> {
    if (userIds.length === 0) return {};
    const idSet = new Set(userIds);
    const counts: Record<string, number> = {};
    for (const cv of this.cvs.values()) {
      if (idSet.has(cv.userId)) counts[cv.userId] = (counts[cv.userId] ?? 0) + 1;
    }
    return counts;
  }

  async findPhotoUrlsByUserId(userId: string): Promise<string[]> {
    const urls: string[] = [];
    for (const cv of this.cvs.values()) {
      if (cv.userId !== userId) continue;
      const photoUrl = cv.content?.personal?.photoUrl;
      if (typeof photoUrl === 'string' && photoUrl.trim().length > 0) {
        urls.push(photoUrl);
      }
    }
    return urls;
  }

  async findReferencedPhotoUrls(photoUrls: string[]): Promise<string[]> {
    const candidateSet = new Set(
      photoUrls.filter((url) => typeof url === 'string' && url.trim().length > 0),
    );
    if (candidateSet.size === 0) return [];
    const referenced = new Set<string>();
    for (const cv of this.cvs.values()) {
      const photoUrl = cv.content?.personal?.photoUrl;
      if (typeof photoUrl === 'string' && candidateSet.has(photoUrl)) {
        referenced.add(photoUrl);
      }
    }
    return Array.from(referenced);
  }

  async hasPhotoUrlForUser(userId: string, photoUrl: string): Promise<boolean> {
    if (photoUrl.trim().length === 0) return false;
    for (const cv of this.cvs.values()) {
      if (cv.userId === userId && cv.content?.personal?.photoUrl === photoUrl) {
        return true;
      }
    }
    return false;
  }

  async isPhotoUrlReferencedElsewhere(
    photoUrl: string,
    excludeCvId: string,
  ): Promise<boolean> {
    if (photoUrl.trim().length === 0) return false;
    for (const cv of this.cvs.values()) {
      if (cv.id !== excludeCvId && cv.content?.personal?.photoUrl === photoUrl) {
        return true;
      }
    }
    return false;
  }

  async deleteManyByUserId(userId: string): Promise<number> {
    let deleted = 0;
    for (const [id, cv] of this.cvs.entries()) {
      if (cv.userId === userId) {
        this.cvs.delete(id);
        deleted += 1;
      }
    }
    return deleted;
  }
}

export class InMemoryUsageQuotaRepository implements UsageQuotaRepository {
  private readonly quotas = new Map<string, UsageQuotaRecord>();
  private key = (userId: string, monthKey: string): string => `${userId}:${monthKey}`;

  seedQuota(record: UsageQuotaRecord): void {
    this.quotas.set(this.key(record.userId, record.monthKey), { ...record });
  }

  async findByUserIdsAndMonth(userIds: string[], monthKey: string): Promise<Record<string, UsageQuotaRecord>> {
    if (userIds.length === 0) return {};
    const result: Record<string, UsageQuotaRecord> = {};
    for (const userId of userIds) {
      const record = this.quotas.get(this.key(userId, monthKey));
      if (record) result[userId] = { ...record };
    }
    return result;
  }

  async aggregateMonthTotals(monthKey: string): Promise<UsageQuotaMonthTotals> {
    const totals = { pdfExportCount: 0, aiSummaryCount: 0, aiBulletsCount: 0 };
    for (const record of this.quotas.values()) {
      if (record.monthKey !== monthKey) continue;
      totals.pdfExportCount += record.pdfExportCount;
      totals.aiSummaryCount += record.aiSummaryCount;
      totals.aiBulletsCount += record.aiBulletsCount;
    }
    return totals;
  }

  async resetUserMonthQuota(userId: string, monthKey: string): Promise<UsageQuotaRecord> {
    const reset: UsageQuotaRecord = { userId, monthKey, aiSummaryCount: 0, aiBulletsCount: 0, pdfExportCount: 0 };
    this.quotas.set(this.key(userId, monthKey), reset);
    return { ...reset };
  }

  async deleteManyByUserId(userId: string): Promise<number> {
    let deleted = 0;
    for (const [mapKey, record] of this.quotas.entries()) {
      if (record.userId === userId) {
        this.quotas.delete(mapKey);
        deleted += 1;
      }
    }
    return deleted;
  }
}
