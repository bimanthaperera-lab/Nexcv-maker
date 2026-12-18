import type {
  CreateTemplateInput,
  ListAdminTemplatesQuery,
  TemplateBundle,
  TemplateMetadata,
  UpdateTemplateInput,
} from '@nexcv/shared';

import type {
  ListTemplatesFilter,
  TemplateRepository,
} from '../repositories/templateRepository.js';
import { AppError } from '../utils/appError.js';

export class TemplateService {
  private readonly templateRepo: TemplateRepository;

  constructor(templateRepo: TemplateRepository) {
    this.templateRepo = templateRepo;
  }

  async listPublicTemplates(
    filter: Omit<ListTemplatesFilter, 'includeInactive'> = {},
  ): Promise<TemplateMetadata[]> {
    return this.templateRepo.listMetadata({
      ...filter,
      includeInactive: false,
    });
  }

  async getPublicTemplateBySlug(slug: string): Promise<TemplateBundle> {
    const template = await this.templateRepo.findBySlug(slug.toLowerCase(), false);
    if (!template) {
      throw new AppError(404, 'NOT_FOUND', `Template "${slug}" was not found`);
    }
    return template;
  }

  async listAdminTemplates(query: ListAdminTemplatesQuery): Promise<TemplateMetadata[]> {
    return this.templateRepo.listMetadata({
      ...(query.category ? { category: query.category } : {}),
      ...(query.tier ? { tier: query.tier } : {}),
      status: query.status,
      includeInactive: true,
    });
  }

  async getAdminTemplateBySlug(slug: string): Promise<TemplateBundle> {
    const template = await this.templateRepo.findBySlug(slug.toLowerCase(), true);
    if (!template) {
      throw new AppError(404, 'NOT_FOUND', `Template "${slug}" was not found`);
    }
    return template;
  }

  async createTemplate(input: CreateTemplateInput): Promise<TemplateBundle> {
    const normalizedSlug = input.slug.trim().toLowerCase();
    const existing = await this.templateRepo.findBySlug(normalizedSlug, true);
    if (existing) {
      throw new AppError(
        409,
        'CONFLICT',
        `Template with slug "${normalizedSlug}" already exists`,
      );
    }

    return this.templateRepo.create({
      ...input,
      slug: normalizedSlug,
    });
  }

  async updateTemplate(
    slug: string,
    input: UpdateTemplateInput,
  ): Promise<TemplateBundle> {
    const updated = await this.templateRepo.updateBySlug(slug.toLowerCase(), input);
    if (!updated) {
      throw new AppError(404, 'NOT_FOUND', `Template "${slug}" was not found`);
    }
    return updated;
  }

  async deleteTemplate(slug: string): Promise<void> {
    const deleted = await this.templateRepo.deleteBySlug(slug.toLowerCase());
    if (!deleted) {
      throw new AppError(404, 'NOT_FOUND', `Template "${slug}" was not found`);
    }
  }
}
