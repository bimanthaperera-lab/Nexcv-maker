import type { TemplateBundle, TemplateCategory, TemplateMetadata } from '@nexcv/shared';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../../lib/apiClient';

export const TEMPLATES_LIST_QUERY_KEY = ['templates'] as const;
export const TEMPLATE_BUNDLE_QUERY_KEY = ['template-bundle'] as const;
export const TEMPLATE_BUNDLE_STALE_TIME_MS = 60_000;

export function templateBundleQueryKey(slug: string) {
  return [...TEMPLATE_BUNDLE_QUERY_KEY, slug] as const;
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
    staleTime: TEMPLATE_BUNDLE_STALE_TIME_MS,
    refetchOnWindowFocus: false,
    retry: false,
  });
}
