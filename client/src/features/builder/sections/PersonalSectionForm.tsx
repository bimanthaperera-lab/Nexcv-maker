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
  CvPhotoUploadControl,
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
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const [isRemoving, setIsRemoving] = useState(false);
  const mountedRef = useRef(true);
  const activeUserIdRef = useRef<string | null>(isAuthenticated && user ? user.id : null);
  activeUserIdRef.current = isAuthenticated && user ? user.id : null;

  const personal = draft.content.personal;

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
      const targetUserId = activeUserIdRef.current;
      const targetDraftId = draft.id;
      const uploaded = await uploadCvPhotoApi(file, options);
      if (
        !options.signal.aborted &&
        targetUserId !== null &&
        activeUserIdRef.current === targetUserId &&
        useCvBuilderStore.getState().activeDraftId === targetDraftId
      ) {
        updatePersonal({ photoUrl: uploaded.photoUrl });
      }
      return uploaded.photoUrl;
    },
    [draft.id, updatePersonal],
  );

  const handleRemove = useCallback(async (): Promise<void> => {
    const targetUserId = activeUserIdRef.current;
    const targetDraftId = draft.id;
    const currentPhotoUrl = draft.content.personal.photoUrl;
    const isServerBacked = Boolean(draft.isServerBacked);
    const filename = extractFilenameFromPhotoUrl(currentPhotoUrl);

    if (mountedRef.current) setIsRemoving(true);
    try {
      if (isServerBacked && targetUserId && filename) {
        await waitForPendingBuilderSaves(targetUserId);
        try {
          await deleteCvPhotoApi(filename, { cvId: targetDraftId });
        } catch (error: unknown) {
          if (!(error instanceof ApiClientError && error.status === 404)) {
            throw error;
          }
        }
      }
      if (
        targetUserId !== null &&
        activeUserIdRef.current === targetUserId &&
        useCvBuilderStore.getState().activeDraftId === targetDraftId
      ) {
        updatePersonal({ photoUrl: '' });
      }
    } finally {
      if (mountedRef.current) setIsRemoving(false);
    }
  }, [
    draft.id,
    draft.content.personal.photoUrl,
    draft.isServerBacked,
    updatePersonal,
  ]);

  const photoControlProps: Omit<CvPhotoUploadControlProps, 'signInPath'> = {
    photoUrl: personal.photoUrl,
    fullName: personal.fullName,
    isAuthenticated,
    isAuthLoading,
    isRemoving,
    onUploadFile: handleUploadFile,
    onRemove: handleRemove,
  };

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <div className="flex items-center gap-2 text-ink">
          <User className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
          <h2 className="text-base font-semibold tracking-[-0.01em]">Personal details</h2>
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

      <div className="border-t border-border pt-5 space-y-4">
        <p className="text-xs font-medium text-ink">Links</p>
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
      </div>
    </div>
  );
}
