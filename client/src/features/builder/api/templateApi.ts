import type { TemplateBundle, TemplateCategory, TemplateMetadata } from '@nexcv/shared';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../../lib/apiClient';

export const TEMPLATES_LIST_QUERY_KEY = ['templates'] as const;

export function templateBundleQueryKey(slug: string) {
  return ['template-bundle', slug] as const;
}

export function listTemplatesApi(category?: TemplateCategory): Promise<TemplateMetadata[]> {
  const query = category ? `?category=${encodeURIComponent(category)}` : '';
  return apiRequest<TemplateMetadata[]>(`/templates${query}`, { method: 'GET' });
}

export function getTemplateBundleApi(slug: string): Promise<TemplateBundle> {
  return apiRequest<TemplateBundle>(`/templates/${encodeURIComponent(slug)}`, {
    method: 'GET',
  });
}

export function useTemplateBundlePreview(slug: string, enabled: boolean) {
  return useQuery<TemplateBundle>({
    queryKey: templateBundleQueryKey(slug),
    queryFn: () => getTemplateBundleApi(slug),
    enabled,
    staleTime: Infinity,
    retry: false,
  });
}
