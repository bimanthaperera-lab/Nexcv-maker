import type {
  AdminTemplateStatusFilter,
  CreateTemplateInput,
  TemplateBundle,
  TemplateCategory,
  TemplateMetadata,
  TemplateTier,
  UpdateTemplateInput,
} from '@nexcv/shared';

import { TemplateModel, type TemplateDoc } from '../models/Template.js';

export interface ListTemplatesFilter {
  category?: TemplateCategory;
  tier?: TemplateTier;
  includeInactive?: boolean;
  status?: AdminTemplateStatusFilter;
}

export interface TemplateStats {
  total: number;
  active: number;
  inactive: number;
}

export interface UpsertTemplateResult {
  template: TemplateBundle;
  created: boolean;
}

export interface TemplateRepository {
  listMetadata(filter?: ListTemplatesFilter): Promise<TemplateMetadata[]>;
  findBySlug(slug: string, includeInactive?: boolean): Promise<TemplateBundle | null>;
  create(input: CreateTemplateInput): Promise<TemplateBundle>;
  updateBySlug(slug: string, input: UpdateTemplateInput): Promise<TemplateBundle | null>;
  deleteBySlug(slug: string): Promise<boolean>;
  countStats(): Promise<TemplateStats>;
  upsertBySlug(input: CreateTemplateInput): Promise<UpsertTemplateResult>;
}

interface TemplateStatsAggRow {
  total: number;
  active: number;
}

const DEFAULT_TEMPLATE_DESIGN = {
  accentColor: '#2563EB',
  fontFamily: 'Inter' as const,
  fontScale: 1,
  lineHeight: 1.45,
  sectionGap: 16,
};

function toMetadata(doc: TemplateDoc): TemplateMetadata {
  return {
    id: String(doc._id),
    slug: doc.slug,
    name: doc.name,
    description: doc.description,
    category: doc.category,
    tier: doc.tier,
    version: doc.version,
    previewImageUrl: doc.previewImageUrl ?? null,
    tags: [...doc.tags],
    defaultDesign: {
      accentColor: doc.defaultDesign.accentColor,
      fontFamily: doc.defaultDesign.fontFamily,
      fontScale: doc.defaultDesign.fontScale,
      lineHeight: doc.defaultDesign.lineHeight,
      sectionGap: doc.defaultDesign.sectionGap,
    },
    isActive: doc.isActive,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

function toBundle(doc: TemplateDoc): TemplateBundle {
  return {
    ...toMetadata(doc),
    html: doc.html,
    css: doc.css,
  };
}

export class MongooseTemplateRepository implements TemplateRepository {
  async listMetadata(filter: ListTemplatesFilter = {}): Promise<TemplateMetadata[]> {
    const query: Record<string, unknown> = {};
    if (filter.status === 'active') {
      query.isActive = true;
    } else if (filter.status === 'inactive') {
      query.isActive = false;
    } else if (filter.status === undefined && !filter.includeInactive) {
      query.isActive = true;
    }
    if (filter.category) {
      query.category = filter.category;
    }
    if (filter.tier) {
      query.tier = filter.tier;
    }

    const docs = await TemplateModel.find(query)
      .select('-html -css')
      .sort({ updatedAt: -1 })
      .limit(100);
    return docs.map(toMetadata);
  }

  async findBySlug(slug: string, includeInactive = false): Promise<TemplateBundle | null> {
    const query: Record<string, unknown> = { slug: slug.toLowerCase() };
    if (!includeInactive) {
      query.isActive = true;
    }
    const doc = await TemplateModel.findOne(query);
    return doc ? toBundle(doc) : null;
  }

  async create(input: CreateTemplateInput): Promise<TemplateBundle> {
    const doc = await TemplateModel.create({
      slug: input.slug.toLowerCase(),
      name: input.name,
      description: input.description,
      category: input.category,
      tier: input.tier,
      version: input.version,
      previewImageUrl: input.previewImageUrl ?? null,
      tags: input.tags,
      defaultDesign: {
        ...DEFAULT_TEMPLATE_DESIGN,
        ...input.defaultDesign,
      },
      html: input.html,
      css: input.css,
      isActive: input.isActive,
    });
    return toBundle(doc);
  }

  async updateBySlug(
    slug: string,
    input: UpdateTemplateInput,
  ): Promise<TemplateBundle | null> {
    const existing = await TemplateModel.findOne({ slug: slug.toLowerCase() });
    if (!existing) {
      return null;
    }

    if (input.name !== undefined) existing.name = input.name;
    if (input.description !== undefined) existing.description = input.description;
    if (input.category !== undefined) existing.category = input.category;
    if (input.tier !== undefined) existing.tier = input.tier;
    if (input.version !== undefined) existing.version = input.version;
    if (input.previewImageUrl !== undefined) existing.previewImageUrl = input.previewImageUrl;
    if (input.tags !== undefined) existing.tags = input.tags;
    if (input.html !== undefined) existing.html = input.html;
    if (input.css !== undefined) existing.css = input.css;
    if (input.isActive !== undefined) existing.isActive = input.isActive;
    if (input.defaultDesign !== undefined) {
      existing.defaultDesign = {
        accentColor: input.defaultDesign.accentColor ?? existing.defaultDesign.accentColor,
        fontFamily: input.defaultDesign.fontFamily ?? existing.defaultDesign.fontFamily,
        fontScale: input.defaultDesign.fontScale ?? existing.defaultDesign.fontScale,
        lineHeight: input.defaultDesign.lineHeight ?? existing.defaultDesign.lineHeight,
        sectionGap: input.defaultDesign.sectionGap ?? existing.defaultDesign.sectionGap,
      };
    }

    await existing.save();
    return toBundle(existing);
  }

  async deleteBySlug(slug: string): Promise<boolean> {
    const result = await TemplateModel.deleteOne({ slug: slug.toLowerCase() });
    return result.deletedCount === 1;
  }

  async countStats(): Promise<TemplateStats> {
    const [row] = await TemplateModel.aggregate<TemplateStatsAggRow>([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          active: { $sum: { $cond: [{ $eq: ['$isActive', true] }, 1, 0] } },
        },
      },
    ]);

    const total = row?.total ?? 0;
    const active = row?.active ?? 0;
    return {
      total,
      active,
      inactive: total - active,
    };
  }

  async upsertBySlug(input: CreateTemplateInput): Promise<UpsertTemplateResult> {
    const normalizedSlug = input.slug.trim().toLowerCase();
    const existing = await TemplateModel.findOne({ slug: normalizedSlug });

    if (!existing) {
      const created = await this.create({
        ...input,
        slug: normalizedSlug,
      });
      return { template: created, created: true };
    }

    existing.name = input.name;
    existing.description = input.description;
    existing.category = input.category;
    existing.tier = input.tier;
    existing.version = input.version;
    existing.previewImageUrl = input.previewImageUrl ?? null;
    existing.tags = [...input.tags];
    existing.defaultDesign = {
      ...DEFAULT_TEMPLATE_DESIGN,
      ...input.defaultDesign,
    };
    existing.html = input.html;
    existing.css = input.css;
    await existing.save();

    return { template: toBundle(existing), created: false };
  }
}
