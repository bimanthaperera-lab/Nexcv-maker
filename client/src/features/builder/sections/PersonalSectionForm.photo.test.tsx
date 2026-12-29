// @vitest-environment jsdom
import {
  createDefaultCvDesign,
  createEmptyCvContent,
  type CvDocument,
  type UserProfile,
} from '@nexcv/shared';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError } from '../../../lib/apiClient';
import { useAuth } from '../../auth/useAuth';
import { deleteCvPhotoApi, uploadCvPhotoApi } from '../api/uploadApi';
import { waitForPendingBuilderSaves } from '../hooks/useBuilderSync';
import { STORAGE_KEY, useCvBuilderStore } from '../store/cvBuilderStore';
import { getGuestPhoto, resetGuestPhotoStoreForTests } from '../store/guestPhotoStore';
import { PersonalSectionForm } from './PersonalSectionForm';
import * as photoCropUtils from './photoCropUtils';

vi.mock('../../auth/useAuth', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../api/uploadApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/uploadApi')>();
  return {
    ...actual,
    uploadCvPhotoApi: vi.fn(),
    deleteCvPhotoApi: vi.fn(),
  };
});

vi.mock('../hooks/useBuilderSync', () => ({
  waitForPendingBuilderSaves: vi.fn(),
}));

const USER_ID = 'user-1';
const CV_ID = 'cv-101';
const PHOTO_FILENAME_1 = 'user-1_550e8400-e29b-41d4-a716-446655440000.png';
const PHOTO_URL_1 = `/uploads/${PHOTO_FILENAME_1}`;
const PHOTO_FILENAME_2 = 'user-1_660e8400-e29b-41d4-a716-446655440111.webp';
const PHOTO_URL_2 = `/uploads/${PHOTO_FILENAME_2}`;

const MOCK_USER: UserProfile = {
  id: USER_ID,
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  plan: 'free',
  role: 'user',
  isSuspended: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const originalCreateObjectURL = Object.getOwnPropertyDescriptor(URL, 'createObjectURL');
const originalRevokeObjectURL = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL');

function seedServerDraft(photoUrl = ''): CvDocument {
  const content = createEmptyCvContent();
  content.personal.fullName = 'Ada Lovelace';
  content.personal.photoUrl = photoUrl;
  const doc: CvDocument = {
    id: CV_ID,
    userId: USER_ID,
    title: 'Ada CV',
    templateSlug: 'modern-minimal',
    design: createDefaultCvDesign(),
    content,
    isPublic: false,
    shareSlug: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
  useCvBuilderStore.getState().clearForAuthenticatedSession();
  useCvBuilderStore.getState().upsertServerDraft(doc, true);
  return doc;
}

function seedLocalDraft(): string {
  localStorage.clear();
  useCvBuilderStore.getState().resetToLocalDrafts();
  const draft = useCvBuilderStore.getState().getActiveDraft();
  useCvBuilderStore.getState().updatePersonal({ fullName: 'Ada Lovelace', photoUrl: '' });
  return draft.id;
}

function mockAuthState(overrides?: {
  user?: UserProfile | null;
  isAuthenticated?: boolean;
  isLoading?: boolean;
}) {
  vi.mocked(useAuth).mockReturnValue({
    user: overrides && 'user' in overrides ? (overrides.user ?? null) : MOCK_USER,
    isAuthenticated: overrides?.isAuthenticated ?? true,
    isLoading: overrides?.isLoading ?? false,
    loginMutation: {} as ReturnType<typeof useAuth>['loginMutation'],
    registerMutation: {} as ReturnType<typeof useAuth>['registerMutation'],
    logoutMutation: {} as ReturnType<typeof useAuth>['logoutMutation'],
    logoutAllMutation: {} as ReturnType<typeof useAuth>['logoutAllMutation'],
  });
}

function createImageFile(name: string, type: string): File {
  return new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], name, { type });
}

async function selectAndConfirmPhoto(inputFile: File, bakedFile: File = inputFile): Promise<void> {
  vi.spyOn(photoCropUtils, 'exportAdjustedPhotoToFile').mockResolvedValueOnce(bakedFile);
  const input = screen.getByLabelText('Choose profile photo') as HTMLInputElement;
  fireEvent.change(input, { target: { files: [inputFile] } });

  const previewImg = (await screen.findByAltText('Profile photo preview')) as HTMLImageElement;
  Object.defineProperty(previewImg, 'naturalWidth', { value: 640, configurable: true });
  Object.defineProperty(previewImg, 'naturalHeight', { value: 640, configurable: true });
  fireEvent.load(previewImg);

  const saveButton = screen.getByRole('button', { name: 'Save photo' }) as HTMLButtonElement;
  await waitFor(() => {
    expect(saveButton.disabled).toBe(false);
  });
  fireEvent.click(saveButton);
}

beforeEach(() => {
  resetGuestPhotoStoreForTests();
  let counter = 0;
  Object.defineProperty(URL, 'createObjectURL', {
    value: vi.fn(() => `blob:test-${++counter}`),
    configurable: true,
    writable: true,
  });
  Object.defineProperty(URL, 'revokeObjectURL', {
    value: vi.fn(),
    configurable: true,
    writable: true,
  });
  vi.mocked(uploadCvPhotoApi).mockReset();
  vi.mocked(deleteCvPhotoApi).mockReset();
  vi.mocked(waitForPendingBuilderSaves).mockReset();
  vi.mocked(waitForPendingBuilderSaves).mockResolvedValue(undefined);
});

afterEach(() => {
  cleanup();
  resetGuestPhotoStoreForTests();
  localStorage.clear();
  vi.unstubAllGlobals();
  if (originalCreateObjectURL) {
    Object.defineProperty(URL, 'createObjectURL', originalCreateObjectURL);
  } else {
    delete (URL as unknown as Record<string, unknown>).createObjectURL;
  }
  if (originalRevokeObjectURL) {
    Object.defineProperty(URL, 'revokeObjectURL', originalRevokeObjectURL);
  } else {
    delete (URL as unknown as Record<string, unknown>).revokeObjectURL;
  }
  vi.restoreAllMocks();
});

describe('PersonalSectionForm photo integration (TC-UPL-011)', () => {
  it('uploads a valid PNG and updates draft.content.personal.photoUrl in cvBuilderStore', async () => {
    mockAuthState();
    seedServerDraft('');
    vi.mocked(uploadCvPhotoApi).mockResolvedValueOnce({
      photoUrl: PHOTO_URL_1,
      filename: PHOTO_FILENAME_1,
    });

    render(
      <MemoryRouter initialEntries={[`/builder/${CV_ID}`]}>
        <PersonalSectionForm />
      </MemoryRouter>,
    );

    const png = createImageFile('headshot.png', 'image/png');
    await selectAndConfirmPhoto(png);

    await waitFor(() => {
      expect(useCvBuilderStore.getState().getActiveDraft().content.personal.photoUrl).toBe(
        PHOTO_URL_1,
      );
    });
    expect(uploadCvPhotoApi).toHaveBeenCalledTimes(1);
    expect(vi.mocked(uploadCvPhotoApi).mock.calls[0]?.[0]).toBe(png);
  });

  it('replaces an existing photo and updates personal.photoUrl to the new canonical URL', async () => {
    mockAuthState();
    seedServerDraft(PHOTO_URL_1);
    vi.mocked(uploadCvPhotoApi).mockResolvedValueOnce({
      photoUrl: PHOTO_URL_2,
      filename: PHOTO_FILENAME_2,
    });

    render(
      <MemoryRouter initialEntries={[`/builder/${CV_ID}`]}>
        <PersonalSectionForm />
      </MemoryRouter>,
    );

    expect(screen.getByRole('button', { name: 'Replace' })).toBeTruthy();

    const webp = createImageFile('new-headshot.webp', 'image/webp');
    await selectAndConfirmPhoto(webp);

    await waitFor(() => {
      expect(useCvBuilderStore.getState().getActiveDraft().content.personal.photoUrl).toBe(
        PHOTO_URL_2,
      );
    });
    expect(uploadCvPhotoApi).toHaveBeenCalledTimes(1);
  });

  it('awaits waitForPendingBuilderSaves before calling deleteCvPhotoApi and clears personal.photoUrl', async () => {
    const user = userEvent.setup();
    mockAuthState();
    seedServerDraft(PHOTO_URL_1);

    const callOrder: string[] = [];
    vi.mocked(waitForPendingBuilderSaves).mockImplementationOnce(async () => {
      callOrder.push('waitForPendingBuilderSaves');
    });
    vi.mocked(deleteCvPhotoApi).mockImplementationOnce(async () => {
      callOrder.push('deleteCvPhotoApi');
      return { deleted: true, filename: PHOTO_FILENAME_1 };
    });

    render(
      <MemoryRouter initialEntries={[`/builder/${CV_ID}`]}>
        <PersonalSectionForm />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'Remove' }));

    await waitFor(() => {
      expect(useCvBuilderStore.getState().getActiveDraft().content.personal.photoUrl).toBe('');
    });
    expect(waitForPendingBuilderSaves).toHaveBeenCalledWith(USER_ID);
    expect(deleteCvPhotoApi).toHaveBeenCalledWith(PHOTO_FILENAME_1, { cvId: CV_ID });
    expect(callOrder).toEqual(['waitForPendingBuilderSaves', 'deleteCvPhotoApi']);
  });

  it('tolerates 404 from deleteCvPhotoApi gracefully and still clears personal.photoUrl', async () => {
    const user = userEvent.setup();
    mockAuthState();
    seedServerDraft(PHOTO_URL_1);

    vi.mocked(deleteCvPhotoApi).mockRejectedValueOnce(
      new ApiClientError({
        status: 404,
        code: 'NOT_FOUND',
        message: 'Photo not found.',
      }),
    );

    render(
      <MemoryRouter initialEntries={[`/builder/${CV_ID}`]}>
        <PersonalSectionForm />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'Remove' }));

    await waitFor(() => {
      expect(useCvBuilderStore.getState().getActiveDraft().content.personal.photoUrl).toBe('');
    });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('saves guest photo locally in guestPhotoStore without calling upload API or storing base64 in personal.photoUrl/localStorage, and removes locally', async () => {
    const user = userEvent.setup();
    mockAuthState({ user: null, isAuthenticated: false, isLoading: false });
    const draftId = seedLocalDraft();

    render(
      <MemoryRouter initialEntries={[`/builder/${draftId}`]}>
        <PersonalSectionForm />
      </MemoryRouter>,
    );

    const signInLink = screen.getByRole('link', { name: 'Sign in' }) as HTMLAnchorElement;
    expect(signInLink.getAttribute('href')).toBe(`/login?returnTo=%2Fbuilder%2F${draftId}`);
    expect(screen.getByText(/Saved in this browser\./)).toBeTruthy();

    const guestPng = createImageFile('guest-headshot.png', 'image/png');
    await selectAndConfirmPhoto(guestPng);

    await waitFor(() => {
      expect(useCvBuilderStore.getState().getActiveDraft().hasLocalPhoto).toBe(true);
    });

    const storedRecord = await getGuestPhoto(draftId);
    expect(storedRecord?.dataUrl).toMatch(/^data:image\/png;base64,/);
    expect(useCvBuilderStore.getState().getActiveDraft().content.personal.photoUrl).toBe('');
    expect(localStorage.getItem(STORAGE_KEY) ?? '').not.toContain('data:image/');
    expect(uploadCvPhotoApi).not.toHaveBeenCalled();

    const previewImg = (await screen.findByAltText('Ada Lovelace profile photo')) as HTMLImageElement;
    expect(previewImg.src).toBe(storedRecord?.dataUrl);

    await user.click(screen.getByRole('button', { name: 'Remove' }));

    await waitFor(() => {
      expect(useCvBuilderStore.getState().getActiveDraft().hasLocalPhoto).toBeFalsy();
    });
    expect(await getGuestPhoto(draftId)).toBeNull();
    expect(deleteCvPhotoApi).not.toHaveBeenCalled();
  });

  it('routes authenticated un-imported local draft photo uploads to guestPhotoStore with local-draft note', async () => {
    mockAuthState({ user: MOCK_USER, isAuthenticated: true, isLoading: false });
    const draftId = seedLocalDraft();

    render(
      <MemoryRouter initialEntries={[`/builder/${draftId}`]}>
        <PersonalSectionForm />
      </MemoryRouter>,
    );

    expect(
      screen.getByText('Saved in this browser until you import this draft.'),
    ).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Sign in' })).toBeNull();

    const png = createImageFile('local-auth.png', 'image/png');
    await selectAndConfirmPhoto(png);

    await waitFor(() => {
      expect(useCvBuilderStore.getState().getActiveDraft().hasLocalPhoto).toBe(true);
    });
    expect(useCvBuilderStore.getState().getActiveDraft().content.personal.photoUrl).toBe('');
    expect(localStorage.getItem(STORAGE_KEY) ?? '').not.toContain('data:image/');
    expect((await getGuestPhoto(draftId))?.dataUrl).toMatch(/^data:image\/png;base64,/);
    expect(uploadCvPhotoApi).not.toHaveBeenCalled();
  });

  it('surfaces consumer-safe alert copy without technical jargon on network and 502 photo removal failures', async () => {
    const user = userEvent.setup();
    const actualUploadApi =
      await vi.importActual<typeof import('../api/uploadApi')>('../api/uploadApi');
    mockAuthState();
    seedServerDraft(PHOTO_URL_1);

    vi.mocked(deleteCvPhotoApi).mockImplementation((...args) =>
      actualUploadApi.deleteCvPhotoApi(...args),
    );

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    render(
      <MemoryRouter initialEntries={[`/builder/${CV_ID}`]}>
        <PersonalSectionForm />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'Remove' }));

    const networkAlert = await screen.findByRole('alert');
    expect(networkAlert.textContent).toBe(
      'Could not connect to remove your photo. Please check your connection and try again.',
    );
    expect(networkAlert.textContent).not.toMatch(/Failed to fetch|Load failed|NexCV API|status/i);
    expect(useCvBuilderStore.getState().getActiveDraft().content.personal.photoUrl).toBe(
      PHOTO_URL_1,
    );

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('Bad Gateway', { status: 502 })),
    );

    await user.click(screen.getByRole('button', { name: 'Remove' }));

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe(
        'Unable to remove photo right now. Please try again.',
      );
    });
    expect(screen.getByRole('alert').textContent).not.toMatch(/502|Request failed|Bad Gateway/i);
    expect(useCvBuilderStore.getState().getActiveDraft().content.personal.photoUrl).toBe(
      PHOTO_URL_1,
    );
  });

  it('does not overwrite active draft photoUrl if user logs out mid-upload on the same draft id', async () => {
    mockAuthState();
    seedServerDraft('');

    let resolveUpload: ((res: { photoUrl: string; filename: string }) => void) | null = null;
    const captured: { signal: AbortSignal | null } = { signal: null };
    vi.mocked(uploadCvPhotoApi).mockImplementationOnce(
      (_file, options) =>
        new Promise((resolve) => {
          captured.signal = options?.signal ?? null;
          resolveUpload = resolve;
        }),
    );

    const { rerender } = render(
      <MemoryRouter initialEntries={[`/builder/${CV_ID}`]}>
        <PersonalSectionForm />
      </MemoryRouter>,
    );

    await selectAndConfirmPhoto(createImageFile('headshot.png', 'image/png'));
    await waitFor(() => {
      expect(uploadCvPhotoApi).toHaveBeenCalledTimes(1);
    });

    mockAuthState({ isAuthenticated: false, user: null, isLoading: false });
    rerender(
      <MemoryRouter initialEntries={[`/builder/${CV_ID}`]}>
        <PersonalSectionForm />
      </MemoryRouter>,
    );

    expect(captured.signal?.aborted).toBe(true);
    expect(useCvBuilderStore.getState().activeDraftId).toBe(CV_ID);

    await act(async () => {
      resolveUpload?.({ photoUrl: PHOTO_URL_1, filename: PHOTO_FILENAME_1 });
    });

    expect(useCvBuilderStore.getState().getActiveDraft().content.personal.photoUrl).toBe('');
  });
});
