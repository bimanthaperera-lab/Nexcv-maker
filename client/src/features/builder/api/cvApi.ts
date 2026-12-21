import type { CreateCvInput, CvDocument, UpdateCvInput } from '@nexcv/shared';
import { apiRequest } from '../../../lib/apiClient';

export function listCvsApi(signal?: AbortSignal): Promise<CvDocument[]> {
  return apiRequest<CvDocument[]>('/cvs', { method: 'GET', signal });
}

export function createCvApi(input: CreateCvInput): Promise<CvDocument> {
  return apiRequest<CvDocument>('/cvs', { method: 'POST', body: input });
}

export function getCvApi(id: string): Promise<CvDocument> {
  return apiRequest<CvDocument>(`/cvs/${encodeURIComponent(id)}`, { method: 'GET' });
}

export function updateCvApi(id: string, input: UpdateCvInput): Promise<CvDocument> {
  return apiRequest<CvDocument>(`/cvs/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: input,
  });
}

export function deleteCvApi(id: string): Promise<{ deleted: true; id: string }> {
  return apiRequest<{ deleted: true; id: string }>(`/cvs/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function duplicateCvApi(id: string): Promise<CvDocument> {
  return apiRequest<CvDocument>(`/cvs/${encodeURIComponent(id)}/duplicate`, {
    method: 'POST',
  });
}
