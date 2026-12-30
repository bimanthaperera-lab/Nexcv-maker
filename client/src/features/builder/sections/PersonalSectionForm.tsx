import { Globe, Mail, MapPin, Phone, User } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useInRouterContext, useLocation } from 'react-router-dom';
import { Input } from '../../../components/ui';
import { ApiClientError } from '../../../lib/apiClient';
import { BUILDER_RETURN_TO, buildAuthPath } from '../../auth/authRedirect';
import { useAuth } from '../../auth/useAuth';
import {
  deleteCvPhotoApi,
  extractFilenameFromPhotoUrl,
  uploadCvPhotoApi,
} from '../api/uploadApi';
import { waitForPendingBuilderSaves } from '../hooks/useBuilderSync';
import { useCvBuilderStore } from '../store/cvBuilderStore';
import {
  removeGuestPhoto,
  saveGuestPhoto,
  useGuestPhoto,
} from '../store/guestPhotoStore';
import {
  CvPhotoUploadControl,
  type CvPhotoStorageMode,
  type CvPhotoUploadControlProps,
} from './CvPhotoUploadControl';

function RouterAwarePhotoUpload(
  props: Omit<CvPhotoUploadControlProps, 'signInPath'>,
) {
  const { pathname } = useLocation();
  const returnTo = pathname.startsWith('/builder') ? pathname : BUILDER_RETURN_TO;
  return (
    <CvPhotoUploadControl
      {...props}
      signInPath={buildAuthPath('/login', returnTo)}
    />
  );
}

export function PersonalSectionForm() {
  const inRouter = useInRouterContext();
  const draft = useCvBuilderStore((state) => state.getActiveDraft());
  const updatePersonal = useCvBuilderStore((state) => state.updatePersonal);
  const setDraftHasLocalPhoto = useCvBuilderStore((state) => state.setDraftHasLocalPhoto);
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const [isRemoving, setIsRemoving] = useState(false);
  const mountedRef = useRef(true);
  const activeUserIdRef = useRef<string | null>(isAuthenticated && user ? user.id : null);
  activeUserIdRef.current = isAuthenticated && user ? user.id : null;

  const personal = draft.content.personal;
  const isServerDraft = isAuthenticated && Boolean(draft.isServerBacked);
  const storageMode: CvPhotoStorageMode = isServerDraft ? 'server' : 'local';
  const guestPhoto = useGuestPhoto(draft.id, !isServerDraft);
  const effectivePhotoUrl = isServerDraft
    ? personal.photoUrl
    : (guestPhoto?.dataUrl || personal.photoUrl);
  const uploadScopeKey = `${user?.id ?? 'guest'}:${storageMode}:${draft.id}`;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const handleUploadFile = useCallback(
    async (
      file: File,
      options: { onProgress: (percent: number) => void; signal: AbortSignal },
    ): Promise<string> => {
      const targetDraftId = draft.id;
      if (isServerDraft) {
        const targetUserId = activeUserIdRef.current;
        const uploaded = await uploadCvPhotoApi(file, options);
        const state = useCvBuilderStore.getState();
        const currentDraft = state.drafts.find((d) => d.id === targetDraftId);
        if (
          !options.signal.aborted &&
          targetUserId !== null &&
          activeUserIdRef.current === targetUserId &&
          state.activeDraftId === targetDraftId &&
          Boolean(currentDraft?.isServerBacked)
        ) {
          updatePersonal({ photoUrl: uploaded.photoUrl });
        }
        return uploaded.photoUrl;
      }

      const saved = await saveGuestPhoto(targetDraftId, file, options);
      const state = useCvBuilderStore.getState();
      const currentDraft = state.drafts.find((d) => d.id === targetDraftId);
      if (
        !options.signal.aborted &&
        state.activeDraftId === targetDraftId &&
        currentDraft !== undefined &&
        !currentDraft.isServerBacked
      ) {
        setDraftHasLocalPhoto(targetDraftId, true);
      }
      return saved.dataUrl;
    },
    [draft.id, isServerDraft, setDraftHasLocalPhoto, updatePersonal],
  );

  const handleRemove = useCallback(async (): Promise<void> => {
    const targetDraftId = draft.id;
    const currentPhotoUrl = draft.content.personal.photoUrl;

    if (mountedRef.current) setIsRemoving(true);
    try {
      if (isServerDraft) {
        const targetUserId = activeUserIdRef.current;
        const filename = extractFilenameFromPhotoUrl(currentPhotoUrl);
        if (targetUserId && filename) {
          await waitForPendingBuilderSaves(targetUserId);
          try {
            await deleteCvPhotoApi(filename, { cvId: targetDraftId });
          } catch (error: unknown) {
            if (!(error instanceof ApiClientError && error.status === 404)) {
              throw error;
            }
          }
        }
        const state = useCvBuilderStore.getState();
        const currentDraft = state.drafts.find((d) => d.id === targetDraftId);
        if (
          targetUserId !== null &&
          activeUserIdRef.current === targetUserId &&
          state.activeDraftId === targetDraftId &&
          Boolean(currentDraft?.isServerBacked)
        ) {
          updatePersonal({ photoUrl: '' });
        }
        return;
      }

      await removeGuestPhoto(targetDraftId);
      const state = useCvBuilderStore.getState();
      const currentDraft = state.drafts.find((d) => d.id === targetDraftId);
      if (
        state.activeDraftId === targetDraftId &&
        currentDraft !== undefined &&
        !currentDraft.isServerBacked
      ) {
        setDraftHasLocalPhoto(targetDraftId, false);
        if (currentPhotoUrl) {
          updatePersonal({ photoUrl: '' });
        }
      }
    } finally {
      if (mountedRef.current) setIsRemoving(false);
    }
  }, [
    draft.id,
    draft.content.personal.photoUrl,
    isServerDraft,
    setDraftHasLocalPhoto,
    updatePersonal,
  ]);

  const photoControlProps: Omit<CvPhotoUploadControlProps, 'signInPath'> = {
    photoUrl: effectivePhotoUrl,
    fullName: personal.fullName,
    isAuthenticated,
    storageMode,
    uploadScopeKey,
    isAuthLoading,
    isRemoving,
    onUploadFile: handleUploadFile,
    onRemove: handleRemove,
  };

  return (
    <div className="space-y-5">
      <header className="space-y-1.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <User className="h-4 w-4" aria-hidden="true" />
          </span>
          <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
            Personal details
          </h2>
        </div>
        <p className="text-xs leading-relaxed text-ink-secondary">
          Header information shown at the top of your resume.
        </p>
      </header>

      {inRouter ? (
        <RouterAwarePhotoUpload {...photoControlProps} />
      ) : (
        <CvPhotoUploadControl
          {...photoControlProps}
          signInPath={buildAuthPath('/login', BUILDER_RETURN_TO)}
        />
      )}

      <section className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-studio-xs">
        <h3 className="text-xs font-semibold text-ink">Identity &amp; contact</h3>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Full name"
            placeholder="Kasun Perera"
            value={personal.fullName}
            onChange={(e) => updatePersonal({ fullName: e.target.value })}
            maxLength={120}
          />
          <Input
            label="Professional headline"
            placeholder="Full-Stack Software Engineer"
            value={personal.headline}
            onChange={(e) => updatePersonal({ headline: e.target.value })}
            maxLength={160}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Email address"
            type="email"
            placeholder="kasun@example.com"
            value={personal.email}
            onChange={(e) => updatePersonal({ email: e.target.value })}
            leftAddon={<Mail className="h-3.5 w-3.5" />}
            maxLength={255}
          />
          <Input
            label="Phone number"
            type="tel"
            placeholder="+94 77 123 4567"
            value={personal.phone}
            onChange={(e) => updatePersonal({ phone: e.target.value })}
            leftAddon={<Phone className="h-3.5 w-3.5" />}
            maxLength={40}
          />
        </div>

        <Input
          label="Location"
          placeholder="Colombo, Sri Lanka"
          value={personal.location}
          onChange={(e) => updatePersonal({ location: e.target.value })}
          leftAddon={<MapPin className="h-3.5 w-3.5" />}
          maxLength={120}
        />
      </section>

      <section className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-studio-xs">
        <h3 className="text-xs font-semibold text-ink">Online profiles</h3>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Portfolio or website"
            type="url"
            placeholder="https://kasun.dev"
            value={personal.website}
            onChange={(e) => updatePersonal({ website: e.target.value })}
            leftAddon={<Globe className="h-3.5 w-3.5" />}
            maxLength={300}
          />
          <Input
            label="LinkedIn"
            placeholder="linkedin.com/in/kasun"
            value={personal.linkedin}
            onChange={(e) => updatePersonal({ linkedin: e.target.value })}
            maxLength={300}
          />
        </div>

        <Input
          label="GitHub"
          placeholder="github.com/kasun"
          value={personal.github}
          onChange={(e) => updatePersonal({ github: e.target.value })}
          maxLength={300}
        />
      </section>
    </div>
  );
}
