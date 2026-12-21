import type { LoginInput, LogoutAllResponse, RegisterInput, UserProfile } from '@nexcv/shared';
import { ApiClientError, apiRequest } from '../../lib/apiClient';

interface AuthUserResponse {
  user: UserProfile;
}

export async function fetchCurrentUser(): Promise<UserProfile | null> {
  try {
    const data = await apiRequest<AuthUserResponse>('/auth/me', {
      method: 'GET',
      skipAuthRefresh: true,
    });
    return data.user;
  } catch (error: unknown) {
    if (error instanceof ApiClientError && error.status === 401) {
      // Try one silent refresh in case only the short-lived access cookie expired
      try {
        const refreshed = await apiRequest<AuthUserResponse>('/auth/refresh', {
          method: 'POST',
          skipAuthRefresh: true,
        });
        return refreshed.user;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function loginUser(input: LoginInput): Promise<UserProfile> {
  const data = await apiRequest<AuthUserResponse>('/auth/login', {
    method: 'POST',
    body: input,
    skipAuthRefresh: true,
  });
  return data.user;
}

export async function registerUser(input: RegisterInput): Promise<UserProfile> {
  const data = await apiRequest<AuthUserResponse>('/auth/register', {
    method: 'POST',
    body: input,
    skipAuthRefresh: true,
  });
  return data.user;
}

export async function logoutUser(): Promise<void> {
  await apiRequest<{ loggedOut: true }>('/auth/logout', {
    method: 'POST',
    skipAuthRefresh: true,
  });
}

export async function logoutAllDevices(): Promise<LogoutAllResponse> {
  return apiRequest<LogoutAllResponse>('/auth/logout-all', {
    method: 'POST',
    skipAuthRefresh: true,
  });
}
