import type {
  AdminTemplateStatusFilter,
  CreateTemplateInput,
  TemplateBundle,
  TemplateMetadata,
  UpdateTemplateInput,
} from '@nexcv/shared';
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { apiRequest } from '../../../lib/apiClient';
import {
  TEMPLATE_BUNDLE_QUERY_KEY,
  templateBundleQueryKey,
} from '../../builder/api/templateApi';
import { useCvBuilderStore } from '../../builder/store/cvBuilderStore';
import { ADMIN_STATS_QUERY_KEY } from './adminApi';

export const ADMIN_TEMPLATES_QUERY_KEY = ['admin', 'templates'] as const;
export const PUBLIC_TEMPLATES_QUERY_KEY = ['templates'] as const;

export function adminTemplatesListKey(status: AdminTemplateStatusFilter = 'all') {
  return [...ADMIN_TEMPLATES_QUERY_KEY, 'list', status] as const;
}

export function adminTemplateDetailKey(slug: string | null) {
  return [...ADMIN_TEMPLATES_QUERY_KEY, 'detail', slug] as const;
}

export interface DeleteAdminTemplateResponse {
  deleted: true;
  slug: string;
}

export interface UpdateAdminTemplateVariables {
  slug: string;
  input: UpdateTemplateInput;
}

export function listAdminTemplatesApi(
  status: AdminTemplateStatusFilter = 'all',
): Promise<TemplateMetadata[]> {
  const query = `?status=${encodeURIComponent(status)}`;
  return apiRequest<TemplateMetadata[]>(`/admin/templates${query}`, {
    method: 'GET',
  });
}

export function getAdminTemplateDetailApi(slug: string): Promise<TemplateBundle> {
  return apiRequest<TemplateBundle>(`/admin/templates/${encodeURIComponent(slug)}`, {
    method: 'GET',
  });
}

export function createAdminTemplateApi(
  input: CreateTemplateInput,
): Promise<TemplateBundle> {
  return apiRequest<TemplateBundle>('/admin/templates', {
    method: 'POST',
    body: input,
  });
}

export function updateAdminTemplateApi({
  slug,
  input,
}: UpdateAdminTemplateVariables): Promise<TemplateBundle> {
  return apiRequest<TemplateBundle>(`/admin/templates/${encodeURIComponent(slug)}`, {
    method: 'PATCH',
    body: input,
  });
}

export function deleteAdminTemplateApi(
  slug: string,
): Promise<DeleteAdminTemplateResponse> {
  return apiRequest<DeleteAdminTemplateResponse>(
    `/admin/templates/${encodeURIComponent(slug)}`,
    { method: 'DELETE' },
  );
}

async function invalidateTemplateCaches(queryClient: QueryClient): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ADMIN_TEMPLATES_QUERY_KEY }),
    queryClient.invalidateQueries({ queryKey: ADMIN_STATS_QUERY_KEY }),
    queryClient.invalidateQueries({ queryKey: PUBLIC_TEMPLATES_QUERY_KEY }),
    queryClient.invalidateQueries({ queryKey: TEMPLATE_BUNDLE_QUERY_KEY }),
  ]);
}

export function useAdminTemplates(status: AdminTemplateStatusFilter = 'all') {
  return useQuery<TemplateMetadata[]>({
    queryKey: adminTemplatesListKey(status),
    queryFn: () => listAdminTemplatesApi(status),
    retry: false,
    staleTime: 30_000,
  });
}

export function useAdminTemplateDetail(slug: string | null) {
  return useQuery<TemplateBundle>({
    queryKey: adminTemplateDetailKey(slug),
    queryFn: () => getAdminTemplateDetailApi(slug as string),
    enabled: Boolean(slug),
    retry: false,
    staleTime: 30_000,
  });
}

export function useAdminTemplateBundlePreview(slug: string, enabled: boolean) {
  return useQuery<TemplateBundle>({
    queryKey: adminTemplateDetailKey(slug),
    queryFn: () => getAdminTemplateDetailApi(slug),
    enabled: enabled && Boolean(slug),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  });
}

export function useCreateAdminTemplate() {
  const queryClient = useQueryClient();

  return useMutation<TemplateBundle, Error, CreateTemplateInput>({
    mutationFn: createAdminTemplateApi,
    onSuccess: async (created) => {
      queryClient.setQueryData(adminTemplateDetailKey(created.slug), created);
      await invalidateTemplateCaches(queryClient);
    },
  });
}

export function useUpdateAdminTemplate() {
  const queryClient = useQueryClient();

  return useMutation<TemplateBundle, Error, UpdateAdminTemplateVariables>({
    mutationFn: updateAdminTemplateApi,
    onSuccess: async (updated) => {
      queryClient.setQueryData(adminTemplateDetailKey(updated.slug), updated);
      if (updated.isActive) {
        queryClient.setQueryData(templateBundleQueryKey(updated.slug), updated);
      } else {
        queryClient.removeQueries({ queryKey: templateBundleQueryKey(updated.slug), exact: true });
      }
      const store = useCvBuilderStore.getState();
      if (store.activeTemplateBundle?.slug === updated.slug) {
        store.setActiveTemplateBundle(
          updated.isActive
            ? {
                slug: updated.slug,
                name: updated.name,
                html: updated.html,
                css: updated.css,
                version: updated.version,
              }
            : null,
        );
      }
      await invalidateTemplateCaches(queryClient);
    },
  });
}

export function useDeleteAdminTemplate() {
  const queryClient = useQueryClient();

  return useMutation<DeleteAdminTemplateResponse, Error, string>({
    mutationFn: deleteAdminTemplateApi,
    onSuccess: async (_result, slug) => {
      queryClient.removeQueries({ queryKey: adminTemplateDetailKey(slug), exact: true });
      queryClient.removeQueries({ queryKey: templateBundleQueryKey(slug), exact: true });
      const store = useCvBuilderStore.getState();
      if (store.activeTemplateBundle?.slug === slug) {
        store.setActiveTemplateBundle(null);
      }
      await invalidateTemplateCaches(queryClient);
    },
  });
}
