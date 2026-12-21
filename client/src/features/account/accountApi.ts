import type {
  AccountQuotaSummaryResponse,
  ChangePasswordInput,
  ChangePasswordResponse,
  DeleteAccountInput,
  DeleteAccountResponse,
  UpdateAccountInput,
  UpdateAccountResponse,
} from '@nexcv/shared';
import { apiRequest } from '../../lib/apiClient';

export async function fetchAccountSummary(): Promise<AccountQuotaSummaryResponse> {
  return apiRequest<AccountQuotaSummaryResponse>('/users/me', {
    method: 'GET',
  });
}

export async function updateAccountName(input: UpdateAccountInput): Promise<UpdateAccountResponse> {
  return apiRequest<UpdateAccountResponse>('/users/me', {
    method: 'PATCH',
    body: input,
  });
}

export async function changeAccountPassword(
  input: ChangePasswordInput,
): Promise<ChangePasswordResponse> {
  return apiRequest<ChangePasswordResponse>('/users/me/password', {
    method: 'PATCH',
    body: input,
  });
}

export async function deleteAccount(input: DeleteAccountInput): Promise<DeleteAccountResponse> {
  return apiRequest<DeleteAccountResponse>('/users/me', {
    method: 'DELETE',
    body: input,
  });
}
