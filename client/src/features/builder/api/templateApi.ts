import type { TemplateBundle, TemplateCategory, TemplateMetadata } from '@nexcv/shared';
import { apiRequest } from '../../../lib/apiClient';

export function listTemplatesApi(category?: TemplateCategory): Promise<TemplateMetadata[]> {
  const query = category ? `?category=${encodeURIComponent(category)}` : '';
  return apiRequest<TemplateMetadata[]>(`/templates${query}`, { method: 'GET' });
}

export function getTemplateBundleApi(slug: string): Promise<TemplateBundle> {
  return apiRequest<TemplateBundle>(`/templates/${encodeURIComponent(slug)}`, {
    method: 'GET',
  });
}
