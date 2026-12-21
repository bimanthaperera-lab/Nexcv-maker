import { LogOut, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { Button, Input } from '../../components/ui';
import { useAuth } from '../auth/useAuth';
import { useChangeAccountPassword, useDeleteAccount } from './useAccount';

export interface AccountSecurityTabProps {
  onCloseModal: () => void;
}

export function validatePasswordChange(
  currentPassword: string,
  newPassword: string,
  confirmPassword: string,
): string | null {
  if (currentPassword.length === 0) {
    return 'Enter your current password.';
  }
  if (newPassword.length < 8) {
    return 'New password must be at least 8 characters.';
  }
  if (newPassword.length > 128) {
    return 'New password must be 128 characters or fewer.';
  }
  if (newPassword === currentPassword) {
    return 'New password must be different from your current password.';
  }
  if (confirmPassword !== newPassword) {
    return 'New passwords do not match.';
  }
  return null;
}

export function AccountSecurityTab({ onCloseModal }: AccountSecurityTabProps) {
  const navigate = useNavigate();
  const { logoutAllMutation } = useAuth();
  const changePasswordMutation = useChangeAccountPassword();
  const deleteAccountMutation = useDeleteAccount();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  const [sessionsError, setSessionsError] = useState<string | null>(null);

  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handlePasswordSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    const validationError = validatePasswordChange(currentPassword, newPassword, confirmPassword);
    if (validationError) {
      setPasswordError(validationError);
      return;
    }

    try {
      await changePasswordMutation.mutateAsync({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess('Password updated. Your current session remains signed in.');
      toast.success('Password updated.');
    } catch (error: unknown) {
      setPasswordError(
        error instanceof Error ? error.message : 'Unable to update password right now.',
      );
    }
  };

  const handleLogoutAll = async () => {
    setSessionsError(null);
    try {
      await logoutAllMutation.mutateAsync();
      toast.success('Signed out of all devices.');
      onCloseModal();
      navigate('/login', { replace: true });
    } catch (error: unknown) {
      setSessionsError(
        error instanceof Error ? error.message : 'Unable to revoke active sessions right now.',
      );
    }
  };

  const handleDeleteSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setDeleteError(null);

    if (deletePassword.length === 0) {
      setDeleteError('Enter your current password to confirm deletion.');
      return;
    }

    try {
      await deleteAccountMutation.mutateAsync({ password: deletePassword });
      setDeletePassword('');
      toast.success('Account deleted.');
      onCloseModal();
      navigate('/', { replace: true });
    } catch (error: unknown) {
      setDeleteError(
        error instanceof Error ? error.message : 'Unable to delete account right now.',
      );
    }
  };

  return (
    <div className="divide-y divide-border">
      <section aria-labelledby="account-password-heading" className="pb-5">
        <h3 id="account-password-heading" className="text-xs font-semibold text-ink">
          Change password
        </h3>
        <p className="mt-1 text-xs text-ink-secondary">
          Update your password while keeping this browser session signed in.
        </p>

        <form className="mt-3.5 space-y-3" onSubmit={(e) => void handlePasswordSubmit(e)} noValidate>
          <Input
            label="Current password"
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => {
              setCurrentPassword(e.target.value);
              if (passwordError) setPasswordError(null);
            }}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="New password"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                if (passwordError) setPasswordError(null);
              }}
            />
            <Input
              label="Confirm new password"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (passwordError) setPasswordError(null);
              }}
            />
          </div>

          {passwordError && (
            <p role="alert" className="text-xs text-danger">
              {passwordError}
            </p>
          )}
          {passwordSuccess && (
            <p role="status" className="text-xs text-success">
              {passwordSuccess}
            </p>
          )}

          <div className="pt-0.5">
            <Button type="submit" size="sm" loading={changePasswordMutation.isPending}>
              Update password
            </Button>
          </div>
        </form>
      </section>

      <section aria-labelledby="account-sessions-heading" className="py-5">
        <h3 id="account-sessions-heading" className="text-xs font-semibold text-ink">
          Active sessions
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
          Revoke every active browser and device signed into your NexCV account. You will be
          redirected to sign in again.
        </p>

        {sessionsError && (
          <p role="alert" className="mt-2.5 text-xs text-danger">
            {sessionsError}
          </p>
        )}

        <div className="mt-3">
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<LogOut className="h-3.5 w-3.5" aria-hidden="true" />}
            loading={logoutAllMutation.isPending}
            onClick={() => void handleLogoutAll()}
          >
            Sign out all devices
          </Button>
        </div>
      </section>

      <section aria-labelledby="account-delete-heading" className="pt-5">
        <div className="rounded-lg border border-danger/30 bg-danger-soft/40 p-4">
          <h3 id="account-delete-heading" className="text-xs font-semibold text-danger">
            Delete account
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
            This permanently deletes your account, all saved resumes, monthly usage quotas, and
            uploaded CV photos. This action cannot be undone.
          </p>

          <form
            className="mt-3.5 space-y-3"
            onSubmit={(e) => void handleDeleteSubmit(e)}
            noValidate
          >
            <Input
              label="Current password to confirm"
              type="password"
              autoComplete="current-password"
              value={deletePassword}
              error={deleteError ?? undefined}
              onChange={(e) => {
                setDeletePassword(e.target.value);
                if (deleteError) setDeleteError(null);
              }}
            />
            <Button
              type="submit"
              size="sm"
              variant="danger"
              leftIcon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
              disabled={deletePassword.length === 0}
              loading={deleteAccountMutation.isPending}
            >
              Delete account
            </Button>
          </form>
        </div>
      </section>
    </div>
  );
}
